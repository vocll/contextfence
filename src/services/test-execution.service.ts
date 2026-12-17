import { CampaignStatus, CycleStatus, RunStatus } from "../domain/enums";
import { ContextFenceError, ErrorCode } from "../domain/errors";
import type {
  AccessTestResponse,
  AuthContext,
  CanaryResultView,
  CycleStatusValue,
  CycleSummaryView,
  OutcomeValue,
} from "../domain/types";
import { InputValidationError, parseUuid } from "../domain/validation";
import { CampaignRepository } from "../repositories/campaign.repository";
import { CanaryRepository } from "../repositories/canary.repository";
import { CycleRepository } from "../repositories/cycle.repository";
import { ExpectationRepository } from "../repositories/expectation.repository";
import { ParticipantRepository } from "../repositories/participant.repository";
import { ResultRepository } from "../repositories/result.repository";
import { RunRepository } from "../repositories/run.repository";
import { nowUtcIso } from "../shared/time";
import { AuditService } from "./audit.service";
import { AuthorizationPolicy } from "./auth-context.service";
import { EvidenceValidator } from "./evidence-validator";
import { PolicyEvaluator, summarizeResultsOutcome } from "./policy-evaluator";
import { QueryResultNormalizer } from "./query-result-normalizer";
import { TeamworkGraphService } from "./teamwork-graph.service";

const DEFAULT_MAX_CHECKPOINT_AGE_MS = 24 * 60 * 60 * 1000;

export class TestExecutionService {
  private readonly campaignRepo: CampaignRepository;
  private readonly canaryRepo: CanaryRepository;
  private readonly participantRepo: ParticipantRepository;
  private readonly expectationRepo: ExpectationRepository;
  private readonly cycleRepo: CycleRepository;
  private readonly runRepo: RunRepository;
  private readonly resultRepo: ResultRepository;
  private readonly teamworkGraphService: TeamworkGraphService;
  private readonly normalizer: QueryResultNormalizer;
  private readonly evidenceValidator: EvidenceValidator;
  private readonly policyEvaluator: PolicyEvaluator;
  private readonly auditService: AuditService;
  private readonly authPolicy: AuthorizationPolicy;
  private readonly maxCheckpointAgeMs: number;

  constructor(deps?: {
    campaignRepo?: CampaignRepository;
    canaryRepo?: CanaryRepository;
    participantRepo?: ParticipantRepository;
    expectationRepo?: ExpectationRepository;
    cycleRepo?: CycleRepository;
    runRepo?: RunRepository;
    resultRepo?: ResultRepository;
    teamworkGraphService?: TeamworkGraphService;
    normalizer?: QueryResultNormalizer;
    evidenceValidator?: EvidenceValidator;
    policyEvaluator?: PolicyEvaluator;
    auditService?: AuditService;
    authPolicy?: AuthorizationPolicy;
    maxCheckpointAgeMs?: number;
  }) {
    this.campaignRepo = deps?.campaignRepo ?? new CampaignRepository();
    this.canaryRepo = deps?.canaryRepo ?? new CanaryRepository();
    this.participantRepo = deps?.participantRepo ?? new ParticipantRepository();
    this.expectationRepo = deps?.expectationRepo ?? new ExpectationRepository();
    this.cycleRepo = deps?.cycleRepo ?? new CycleRepository();
    this.runRepo = deps?.runRepo ?? new RunRepository();
    this.resultRepo = deps?.resultRepo ?? new ResultRepository();
    this.teamworkGraphService = deps?.teamworkGraphService ?? new TeamworkGraphService();
    this.normalizer = deps?.normalizer ?? new QueryResultNormalizer();
    this.evidenceValidator = deps?.evidenceValidator ?? new EvidenceValidator();
    this.policyEvaluator = deps?.policyEvaluator ?? new PolicyEvaluator();
    this.authPolicy = deps?.authPolicy ?? new AuthorizationPolicy();
    this.maxCheckpointAgeMs = deps?.maxCheckpointAgeMs ?? DEFAULT_MAX_CHECKPOINT_AGE_MS;
    this.auditService =
      deps?.auditService ??
      new AuditService({
        campaignRepo: this.campaignRepo,
        canaryRepo: this.canaryRepo,
        participantRepo: this.participantRepo,
        cycleRepo: this.cycleRepo,
        runRepo: this.runRepo,
        authPolicy: this.authPolicy,
      });
  }

  async startCycle(auth: AuthContext, campaignId: string): Promise<CycleSummaryView> {
    const validCampaignId = parseUuid(campaignId, "campaignId");
    const [campaign, callerParticipant] = await Promise.all([
      this.campaignRepo.findById(auth.tenantId, validCampaignId),
      this.participantRepo.findByAccountInCampaign(auth.tenantId, validCampaignId, auth.accountId),
    ]);

    this.authPolicy.assertCampaignAccess(auth, campaign, callerParticipant);

    if (campaign!.status === CampaignStatus.ARCHIVED) {
      throw new InputValidationError("Cannot start a test cycle on an archived campaign.");
    }

    const [activeParticipants, activeCanaries, expectations] = await Promise.all([
      this.participantRepo.listActiveByCampaign(auth.tenantId, validCampaignId),
      this.canaryRepo.listActiveByCampaign(auth.tenantId, validCampaignId),
      this.expectationRepo.listByCampaign(auth.tenantId, validCampaignId),
    ]);

    if (activeParticipants.length === 0 || activeCanaries.length === 0) {
      throw new InputValidationError(
        "Campaign must have at least one active participant and one active canary before starting a cycle.",
      );
    }

    const expectedPairCount = activeParticipants.length * activeCanaries.length;
    const activeParticipantSet = new Set(activeParticipants.map((p) => p.id));
    const activeCanarySet = new Set(activeCanaries.map((c) => c.id));
    const configuredActiveCells = expectations.filter(
      (e) => activeParticipantSet.has(e.participantId) && activeCanarySet.has(e.canaryId),
    );
    if (configuredActiveCells.length < expectedPairCount) {
      throw new InputValidationError(
        "Complete the expected visibility matrix for all active participants and canaries before starting a cycle.",
      );
    }

    const cycle = await this.cycleRepo.create(auth.tenantId, {
      planId: validCampaignId,
      startedBy: auth.accountId,
      status: CycleStatus.RUNNING,
    });

    await this.auditService.recordEvent(auth, {
      eventType: "CYCLE_STARTED",
      entityType: "test_cycle",
      entityId: cycle.id,
      payload: { campaignId: validCampaignId },
    });

    return {
      id: cycle.id,
      planId: cycle.planId,
      startedBy: cycle.startedBy,
      startedAt: cycle.startedAt,
      status: cycle.status,
      runCount: 0,
    };
  }

  async runMyAccessTest(auth: AuthContext, cycleId: string): Promise<AccessTestResponse> {
    const validCycleId = parseUuid(cycleId, "cycleId");
    const cycle = await this.cycleRepo.findById(auth.tenantId, validCycleId);
    if (!cycle) {
      throw new ContextFenceError(ErrorCode.CYCLE_NOT_FOUND);
    }
    this.authPolicy.assertTenantMatch(auth, cycle.tenantId);

    const [campaign, callerParticipant] = await Promise.all([
      this.campaignRepo.findById(auth.tenantId, cycle.planId),
      this.participantRepo.findByAccountInCampaign(auth.tenantId, cycle.planId, auth.accountId),
    ]);

    const { participant } = this.authPolicy.assertParticipantExecutionAllowed(
      auth,
      campaign,
      callerParticipant,
    );

    const [activeCanaries, participantExpectations] = await Promise.all([
      this.canaryRepo.listActiveByCampaign(auth.tenantId, campaign!.id),
      this.expectationRepo.listForParticipant(auth.tenantId, campaign!.id, participant.id),
    ]);

    if (activeCanaries.length === 0) {
      throw new ContextFenceError(
        ErrorCode.CANARY_NOT_REGISTERED,
        "No active canary documents are configured for this campaign.",
      );
    }

    const expectationByCanaryId = new Map(participantExpectations.map((e) => [e.canaryId, e]));
    for (const canary of activeCanaries) {
      if (!expectationByCanaryId.has(canary.id)) {
        throw new InputValidationError(
          `Visibility expectation is missing for canary "${canary.label}". Save the matrix before testing.`,
        );
      }
    }

    const requestTime = nowUtcIso();
    const rawResponse = await this.teamworkGraphService.queryVisibleCanaries(
      activeCanaries.map((c) => c.externalObjectId),
    );
    const normalized = this.normalizer.normalize(rawResponse, activeCanaries);

    const positiveControlSatisfied = this.evidenceValidator.isPositiveControlSatisfied(
      normalized,
      activeCanaries,
      expectationByCanaryId,
    );

    const runStatus = normalized.querySucceeded ? RunStatus.COMPLETED : RunStatus.FAILED;
    const savedRun = await this.runRepo.create(auth.tenantId, {
      cycleId: cycle.id,
      participantId: participant.id,
      authenticatedAccountId: auth.accountId,
      queryKeyVersion: normalized.queryKeyVersion,
      requestTime,
      status: runStatus,
      ...(normalized.errorCode ? { errorCode: normalized.errorCode } : {}),
      positiveControlSatisfied,
    });

    const evaluatedEntries = activeCanaries.map((canary) => {
      const expectation = expectationByCanaryId.get(canary.id)!;
      const observedBoolean =
        normalized.querySucceeded &&
        normalized.observedExternalIds.has(canary.externalObjectId.trim());

      const evidence = this.evidenceValidator.validateCanaryEvidence(
        canary,
        observedBoolean,
        normalized,
        positiveControlSatisfied,
        { maxCheckpointAgeMs: this.maxCheckpointAgeMs, nowMs: Date.parse(requestTime) },
      );

      const evaluation = this.policyEvaluator.evaluate({
        expectedVisible: expectation.expectedVisible,
        observedVisible: observedBoolean,
        evidence,
      });

      return {
        canary,
        expectedVisible: expectation.expectedVisible,
        observedVisible: normalized.querySucceeded ? observedBoolean : null,
        outcome: evaluation.outcome,
        reasonCode: evaluation.reasonCode,
      };
    });

    await this.resultRepo.createMany(
      auth.tenantId,
      savedRun.id,
      evaluatedEntries.map((entry) => ({
        canaryId: entry.canary.id,
        expectedVisible: entry.expectedVisible,
        observedVisible: entry.observedVisible,
        outcome: entry.outcome,
        reasonCode: entry.reasonCode,
      })),
    );

    const overallOutcome = summarizeResultsOutcome(evaluatedEntries);

    await this.auditService.recordEvent(auth, {
      eventType: "ACCESS_TEST_EXECUTED",
      entityType: "test_run",
      entityId: savedRun.id,
      payload: {
        campaignId: campaign!.id,
        cycleId: cycle.id,
        participantId: participant.id,
        outcome: overallOutcome,
        positiveControlSatisfied,
        ...(normalized.errorCode ? { errorCode: normalized.errorCode } : {}),
      },
    });

    const resultViews: CanaryResultView[] = evaluatedEntries.map((entry) => ({
      canaryId: entry.canary.id,
      label: entry.canary.label,
      expectedVisible: entry.expectedVisible,
      observedVisible: entry.observedVisible,
      outcome: entry.outcome,
      reasonCode: entry.reasonCode,
    }));

    return {
      runId: savedRun.id,
      cycleId: cycle.id,
      authenticatedUserLabel: `${participant.displayLabel} (${auth.accountId})`,
      queryKeyVersion: normalized.queryKeyVersion,
      requestTime,
      outcome: overallOutcome,
      positiveControlSatisfied,
      results: resultViews,
    };
  }

  async finalizeCycle(auth: AuthContext, cycleId: string): Promise<CycleSummaryView> {
    const validCycleId = parseUuid(cycleId, "cycleId");
    const cycle = await this.cycleRepo.findById(auth.tenantId, validCycleId);
    if (!cycle) {
      throw new ContextFenceError(ErrorCode.CYCLE_NOT_FOUND);
    }
    this.authPolicy.assertTenantMatch(auth, cycle.tenantId);

    const [campaign, callerParticipant] = await Promise.all([
      this.campaignRepo.findById(auth.tenantId, cycle.planId),
      this.participantRepo.findByAccountInCampaign(auth.tenantId, cycle.planId, auth.accountId),
    ]);

    this.authPolicy.assertCampaignAccess(auth, campaign, callerParticipant);

    const [activeParticipants, runs] = await Promise.all([
      this.participantRepo.listActiveByCampaign(auth.tenantId, campaign!.id),
      this.runRepo.listByCycle(auth.tenantId, cycle.id),
    ]);

    const completedParticipantIds = new Set(
      runs.filter((r) => r.status === RunStatus.COMPLETED).map((r) => r.participantId),
    );

    let finalStatus: CycleStatusValue;
    if (runs.length === 0 || completedParticipantIds.size === 0) {
      finalStatus = CycleStatus.FAILED;
    } else if (activeParticipants.every((p) => completedParticipantIds.has(p.id))) {
      finalStatus = CycleStatus.COMPLETED;
    } else {
      finalStatus = CycleStatus.PARTIAL;
    }

    const completedAt = nowUtcIso();
    const updated = await this.cycleRepo.updateStatus(
      auth.tenantId,
      campaign!.id,
      cycle.id,
      finalStatus,
      completedAt,
    );

    const resultLists = await Promise.all(
      runs.map((run) => this.resultRepo.listByRun(auth.tenantId, run.id)),
    );
    const flatResults = resultLists.flat();
    const latestOutcome: OutcomeValue | undefined =
      flatResults.length > 0 ? summarizeResultsOutcome(flatResults) : undefined;

    await this.auditService.recordEvent(auth, {
      eventType: "CYCLE_FINALIZED",
      entityType: "test_cycle",
      entityId: cycle.id,
      payload: { campaignId: campaign!.id, status: finalStatus, runCount: runs.length },
    });

    return {
      id: updated!.id,
      planId: updated!.planId,
      startedBy: updated!.startedBy,
      startedAt: updated!.startedAt,
      ...(updated!.completedAt ? { completedAt: updated!.completedAt } : {}),
      status: updated!.status,
      runCount: runs.length,
      ...(latestOutcome ? { latestOutcome } : {}),
    };
  }
}
