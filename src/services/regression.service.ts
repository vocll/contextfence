import { Outcome } from "../domain/enums";
import { ContextFenceError, ErrorCode } from "../domain/errors";
import type {
  AuthContext,
  CanaryComparisonDiff,
  CycleSummaryView,
  OutcomeValue,
  RunComparisonView,
} from "../domain/types";
import { InputValidationError, parseUuid } from "../domain/validation";
import { CampaignRepository } from "../repositories/campaign.repository";
import { CanaryRepository } from "../repositories/canary.repository";
import { CycleRepository } from "../repositories/cycle.repository";
import { ParticipantRepository } from "../repositories/participant.repository";
import { ResultRepository } from "../repositories/result.repository";
import { RunRepository } from "../repositories/run.repository";
import { AuthorizationPolicy } from "./auth-context.service";
import { EvidenceService } from "./evidence.service";
import { summarizeResultsOutcome } from "./policy-evaluator";

export class RegressionService {
  private readonly campaignRepo: CampaignRepository;
  private readonly canaryRepo: CanaryRepository;
  private readonly participantRepo: ParticipantRepository;
  private readonly cycleRepo: CycleRepository;
  private readonly runRepo: RunRepository;
  private readonly resultRepo: ResultRepository;
  private readonly evidenceService: EvidenceService;
  private readonly authPolicy: AuthorizationPolicy;

  constructor(deps?: {
    campaignRepo?: CampaignRepository;
    canaryRepo?: CanaryRepository;
    participantRepo?: ParticipantRepository;
    cycleRepo?: CycleRepository;
    runRepo?: RunRepository;
    resultRepo?: ResultRepository;
    evidenceService?: EvidenceService;
    authPolicy?: AuthorizationPolicy;
  }) {
    this.campaignRepo = deps?.campaignRepo ?? new CampaignRepository();
    this.canaryRepo = deps?.canaryRepo ?? new CanaryRepository();
    this.participantRepo = deps?.participantRepo ?? new ParticipantRepository();
    this.cycleRepo = deps?.cycleRepo ?? new CycleRepository();
    this.runRepo = deps?.runRepo ?? new RunRepository();
    this.resultRepo = deps?.resultRepo ?? new ResultRepository();
    this.authPolicy = deps?.authPolicy ?? new AuthorizationPolicy();
    this.evidenceService =
      deps?.evidenceService ??
      new EvidenceService({
        campaignRepo: this.campaignRepo,
        canaryRepo: this.canaryRepo,
        participantRepo: this.participantRepo,
        cycleRepo: this.cycleRepo,
        runRepo: this.runRepo,
        resultRepo: this.resultRepo,
        authPolicy: this.authPolicy,
      });
  }

  async listCycles(auth: AuthContext, campaignId: string): Promise<CycleSummaryView[]> {
    const validCampaignId = parseUuid(campaignId, "campaignId");
    const [campaign, callerParticipant] = await Promise.all([
      this.campaignRepo.findById(auth.tenantId, validCampaignId),
      this.participantRepo.findByAccountInCampaign(auth.tenantId, validCampaignId, auth.accountId),
    ]);

    const { role } = this.authPolicy.assertCampaignAccess(auth, campaign, callerParticipant);
    const cycles = await this.cycleRepo.listByCampaign(auth.tenantId, validCampaignId);

    const views: CycleSummaryView[] = [];
    for (const cycle of cycles) {
      const runs = await this.runRepo.listByCycle(auth.tenantId, cycle.id);
      const scopedRuns =
        role === "ADMIN" ? runs : runs.filter((r) => r.authenticatedAccountId === auth.accountId);
      const resultLists = await Promise.all(
        scopedRuns.map((run) => this.resultRepo.listByRun(auth.tenantId, run.id)),
      );
      const flatResults = resultLists.flat();
      const latestOutcome: OutcomeValue | undefined =
        flatResults.length > 0 ? summarizeResultsOutcome(flatResults) : undefined;

      views.push({
        id: cycle.id,
        planId: cycle.planId,
        startedBy: cycle.startedBy,
        startedAt: cycle.startedAt,
        ...(cycle.completedAt ? { completedAt: cycle.completedAt } : {}),
        status: cycle.status,
        runCount: scopedRuns.length,
        ...(latestOutcome ? { latestOutcome } : {}),
      });
    }

    return views;
  }

  async compareRuns(
    auth: AuthContext,
    input: { earlierRunId: string; laterRunId: string },
  ): Promise<RunComparisonView> {
    const earlierRunId = parseUuid(input.earlierRunId, "earlierRunId");
    const laterRunId = parseUuid(input.laterRunId, "laterRunId");
    if (earlierRunId === laterRunId) {
      throw new InputValidationError("Select two distinct runs to compare.");
    }

    const [earlierRun, laterRun] = await Promise.all([
      this.runRepo.findById(auth.tenantId, earlierRunId),
      this.runRepo.findById(auth.tenantId, laterRunId),
    ]);

    if (!earlierRun || !laterRun) {
      throw new ContextFenceError(ErrorCode.RUN_NOT_FOUND);
    }

    this.authPolicy.assertTenantMatch(auth, earlierRun.tenantId);
    this.authPolicy.assertTenantMatch(auth, laterRun.tenantId);

    const [earlierCycle, laterCycle] = await Promise.all([
      this.cycleRepo.findById(auth.tenantId, earlierRun.cycleId),
      this.cycleRepo.findById(auth.tenantId, laterRun.cycleId),
    ]);

    if (!earlierCycle || !laterCycle) {
      throw new ContextFenceError(ErrorCode.CYCLE_NOT_FOUND);
    }

    if (earlierCycle.planId !== laterCycle.planId) {
      throw new ContextFenceError(
        ErrorCode.TENANT_SCOPE_VIOLATION,
        "Cannot compare runs belonging to different campaigns.",
      );
    }

    const campaign = await this.campaignRepo.findById(auth.tenantId, earlierCycle.planId);
    this.authPolicy.assertRunEvidenceAccess(auth, campaign, earlierRun);
    this.authPolicy.assertRunEvidenceAccess(auth, campaign, laterRun);

    const [canaries, participants] = await Promise.all([
      this.canaryRepo.listByCampaign(auth.tenantId, campaign!.id),
      this.participantRepo.listByCampaign(auth.tenantId, campaign!.id),
    ]);

    const canaryMap = new Map(canaries.map((c) => [c.id, c]));
    const participantMap = new Map(participants.map((p) => [p.id, p]));

    const [earlierView, laterView] = await Promise.all([
      this.evidenceService.buildRunEvidenceView(
        auth.tenantId,
        earlierRun,
        canaryMap,
        participantMap,
      ),
      this.evidenceService.buildRunEvidenceView(auth.tenantId, laterRun, canaryMap, participantMap),
    ]);

    const earlierByCanary = new Map(earlierView.results.map((r) => [r.canaryId, r]));
    const laterByCanary = new Map(laterView.results.map((r) => [r.canaryId, r]));
    const allCanaryIds = Array.from(new Set([...earlierByCanary.keys(), ...laterByCanary.keys()]));

    const diffs: CanaryComparisonDiff[] = allCanaryIds.map((canaryId) => {
      const prev = earlierByCanary.get(canaryId);
      const next = laterByCanary.get(canaryId);
      const label = next?.label ?? prev?.label ?? "Unknown Canary";
      const earlierObservedVisible = prev?.observedVisible ?? null;
      const laterObservedVisible = next?.observedVisible ?? null;
      const earlierOutcome = prev?.outcome ?? Outcome.INCONCLUSIVE;
      const laterOutcome = next?.outcome ?? Outcome.INCONCLUSIVE;
      const earlierReasonCode = prev?.reasonCode ?? "CANARY_ABSENT_FROM_RUN";
      const laterReasonCode = next?.reasonCode ?? "CANARY_ABSENT_FROM_RUN";

      return {
        canaryId,
        label,
        earlierObservedVisible,
        laterObservedVisible,
        earlierOutcome,
        laterOutcome,
        earlierReasonCode,
        laterReasonCode,
        changed: earlierObservedVisible !== laterObservedVisible || earlierOutcome !== laterOutcome,
      };
    });

    return {
      earlierRun: earlierView,
      laterRun: laterView,
      diffs,
    };
  }
}
