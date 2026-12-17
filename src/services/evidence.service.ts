import { ContextFenceError, ErrorCode } from "../domain/errors";
import type {
  AuthContext,
  CanaryResultView,
  CycleSummaryView,
  OutcomeValue,
  RunEvidenceView,
} from "../domain/types";
import { parseUuid } from "../domain/validation";
import { CampaignRepository } from "../repositories/campaign.repository";
import { CanaryRepository } from "../repositories/canary.repository";
import { CycleRepository } from "../repositories/cycle.repository";
import { ParticipantRepository } from "../repositories/participant.repository";
import { ResultRepository } from "../repositories/result.repository";
import { RunRepository, type StoredTestRun } from "../repositories/run.repository";
import { AuthorizationPolicy } from "./auth-context.service";
import { summarizeResultsOutcome } from "./policy-evaluator";

export interface CycleResultsView {
  cycle: CycleSummaryView;
  runs: RunEvidenceView[];
}

export class EvidenceService {
  private readonly campaignRepo: CampaignRepository;
  private readonly canaryRepo: CanaryRepository;
  private readonly participantRepo: ParticipantRepository;
  private readonly cycleRepo: CycleRepository;
  private readonly runRepo: RunRepository;
  private readonly resultRepo: ResultRepository;
  private readonly authPolicy: AuthorizationPolicy;

  constructor(deps?: {
    campaignRepo?: CampaignRepository;
    canaryRepo?: CanaryRepository;
    participantRepo?: ParticipantRepository;
    cycleRepo?: CycleRepository;
    runRepo?: RunRepository;
    resultRepo?: ResultRepository;
    authPolicy?: AuthorizationPolicy;
  }) {
    this.campaignRepo = deps?.campaignRepo ?? new CampaignRepository();
    this.canaryRepo = deps?.canaryRepo ?? new CanaryRepository();
    this.participantRepo = deps?.participantRepo ?? new ParticipantRepository();
    this.cycleRepo = deps?.cycleRepo ?? new CycleRepository();
    this.runRepo = deps?.runRepo ?? new RunRepository();
    this.resultRepo = deps?.resultRepo ?? new ResultRepository();
    this.authPolicy = deps?.authPolicy ?? new AuthorizationPolicy();
  }

  async getCycleResults(auth: AuthContext, cycleId: string): Promise<CycleResultsView> {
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
    const { role } = this.authPolicy.assertCampaignAccess(auth, campaign, callerParticipant);

    const [runs, canaries, participants] = await Promise.all([
      this.runRepo.listByCycle(auth.tenantId, cycle.id),
      this.canaryRepo.listByCampaign(auth.tenantId, campaign!.id),
      this.participantRepo.listByCampaign(auth.tenantId, campaign!.id),
    ]);

    const visibleRuns =
      role === "ADMIN" ? runs : runs.filter((r) => r.authenticatedAccountId === auth.accountId);

    const canaryMap = new Map(canaries.map((c) => [c.id, c]));
    const participantMap = new Map(participants.map((p) => [p.id, p]));

    const runEvidenceViews: RunEvidenceView[] = [];
    for (const run of visibleRuns) {
      runEvidenceViews.push(
        await this.buildRunEvidenceView(auth.tenantId, run, canaryMap, participantMap),
      );
    }

    const flatResults = runEvidenceViews.flatMap((r) => r.results);
    const latestOutcome: OutcomeValue | undefined =
      flatResults.length > 0 ? summarizeResultsOutcome(flatResults) : undefined;

    return {
      cycle: {
        id: cycle.id,
        planId: cycle.planId,
        startedBy: cycle.startedBy,
        startedAt: cycle.startedAt,
        ...(cycle.completedAt ? { completedAt: cycle.completedAt } : {}),
        status: cycle.status,
        runCount: visibleRuns.length,
        ...(latestOutcome ? { latestOutcome } : {}),
      },
      runs: runEvidenceViews,
    };
  }

  async getRunEvidence(auth: AuthContext, runId: string): Promise<RunEvidenceView> {
    const validRunId = parseUuid(runId, "runId");
    const run = await this.runRepo.findById(auth.tenantId, validRunId);
    if (!run) {
      throw new ContextFenceError(ErrorCode.RUN_NOT_FOUND);
    }
    this.authPolicy.assertTenantMatch(auth, run.tenantId);

    const cycle = await this.cycleRepo.findById(auth.tenantId, run.cycleId);
    if (!cycle) {
      throw new ContextFenceError(ErrorCode.CYCLE_NOT_FOUND);
    }

    const campaign = await this.campaignRepo.findById(auth.tenantId, cycle.planId);
    this.authPolicy.assertRunEvidenceAccess(auth, campaign, run);

    const [canaries, participants] = await Promise.all([
      this.canaryRepo.listByCampaign(auth.tenantId, campaign!.id),
      this.participantRepo.listByCampaign(auth.tenantId, campaign!.id),
    ]);

    return this.buildRunEvidenceView(
      auth.tenantId,
      run,
      new Map(canaries.map((c) => [c.id, c])),
      new Map(participants.map((p) => [p.id, p])),
    );
  }

  async buildRunEvidenceView(
    tenantId: string,
    run: StoredTestRun,
    canaryMap: ReadonlyMap<string, { id: string; label: string }>,
    participantMap: ReadonlyMap<string, { id: string; displayLabel: string }>,
  ): Promise<RunEvidenceView> {
    const results = await this.resultRepo.listByRun(tenantId, run.id);
    const resultViews: CanaryResultView[] = results.map((r) => ({
      canaryId: r.canaryId,
      label: canaryMap.get(r.canaryId)?.label ?? "Unknown Canary",
      expectedVisible: r.expectedVisible,
      observedVisible: r.observedVisible,
      outcome: r.outcome,
      reasonCode: r.reasonCode,
    }));

    const participant = participantMap.get(run.participantId);
    return {
      runId: run.id,
      cycleId: run.cycleId,
      participantId: run.participantId,
      participantLabel: participant?.displayLabel ?? run.participantId,
      authenticatedAccountId: run.authenticatedAccountId,
      queryKeyVersion: run.queryKeyVersion,
      requestTime: run.requestTime,
      status: run.status,
      ...(run.errorCode ? { errorCode: run.errorCode } : {}),
      positiveControlSatisfied: run.positiveControlSatisfied,
      results: resultViews,
    };
  }
}
