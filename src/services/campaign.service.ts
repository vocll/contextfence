import { CampaignStatus, isEnumValue } from "../domain/enums";
import { ContextFenceError, ErrorCode } from "../domain/errors";
import type {
  AuthContext,
  CampaignDetails,
  CampaignStatusValue,
  CampaignSummary,
  CanaryView,
  CycleSummaryView,
  OutcomeValue,
  ParticipantView,
  VisibilityCell,
} from "../domain/types";
import {
  InputValidationError,
  maskExternalObjectId,
  parseBoolean,
  parseRequiredString,
  parseUuid,
} from "../domain/validation";
import { CampaignRepository } from "../repositories/campaign.repository";
import { CanaryRepository } from "../repositories/canary.repository";
import { CycleRepository } from "../repositories/cycle.repository";
import { ExpectationRepository } from "../repositories/expectation.repository";
import { ParticipantRepository } from "../repositories/participant.repository";
import { ResultRepository } from "../repositories/result.repository";
import { RunRepository } from "../repositories/run.repository";
import { AuditService } from "./audit.service";
import { AuthorizationPolicy } from "./auth-context.service";
import { summarizeResultsOutcome } from "./policy-evaluator";

export class CampaignService {
  private readonly campaignRepo: CampaignRepository;
  private readonly canaryRepo: CanaryRepository;
  private readonly participantRepo: ParticipantRepository;
  private readonly expectationRepo: ExpectationRepository;
  private readonly cycleRepo: CycleRepository;
  private readonly runRepo: RunRepository;
  private readonly resultRepo: ResultRepository;
  private readonly auditService: AuditService;
  private readonly authPolicy: AuthorizationPolicy;

  constructor(deps?: {
    campaignRepo?: CampaignRepository;
    canaryRepo?: CanaryRepository;
    participantRepo?: ParticipantRepository;
    expectationRepo?: ExpectationRepository;
    cycleRepo?: CycleRepository;
    runRepo?: RunRepository;
    resultRepo?: ResultRepository;
    auditService?: AuditService;
    authPolicy?: AuthorizationPolicy;
  }) {
    this.campaignRepo = deps?.campaignRepo ?? new CampaignRepository();
    this.canaryRepo = deps?.canaryRepo ?? new CanaryRepository();
    this.participantRepo = deps?.participantRepo ?? new ParticipantRepository();
    this.expectationRepo = deps?.expectationRepo ?? new ExpectationRepository();
    this.cycleRepo = deps?.cycleRepo ?? new CycleRepository();
    this.runRepo = deps?.runRepo ?? new RunRepository();
    this.resultRepo = deps?.resultRepo ?? new ResultRepository();
    this.authPolicy = deps?.authPolicy ?? new AuthorizationPolicy();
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

  async listCampaigns(auth: AuthContext): Promise<CampaignSummary[]> {
    const [plans, memberPlanIds] = await Promise.all([
      this.campaignRepo.listByTenant(auth.tenantId),
      this.participantRepo.listCampaignIdsForAccount(auth.tenantId, auth.accountId),
    ]);

    const memberPlanSet = new Set(memberPlanIds);
    const accessible = plans.filter(
      (plan) => plan.createdBy === auth.accountId || memberPlanSet.has(plan.id),
    );

    const summaries: CampaignSummary[] = [];
    for (const plan of accessible) {
      const [participants, canaries, latestCycle] = await Promise.all([
        this.participantRepo.listActiveByCampaign(auth.tenantId, plan.id),
        this.canaryRepo.listActiveByCampaign(auth.tenantId, plan.id),
        this.cycleRepo.findLatestByCampaign(auth.tenantId, plan.id),
      ]);

      let latestOutcome: OutcomeValue | undefined;
      if (latestCycle) {
        latestOutcome = await this.computeCycleOutcome(auth.tenantId, latestCycle.id);
      }

      summaries.push({
        id: plan.id,
        name: plan.name,
        status: plan.status,
        participantCount: participants.length,
        canaryCount: canaries.length,
        ...(latestOutcome ? { latestOutcome } : {}),
        updatedAt: plan.updatedAt,
      });
    }

    return summaries;
  }

  async createCampaign(auth: AuthContext, input: { name: string }): Promise<CampaignSummary> {
    const name = parseRequiredString(input.name, "name", { minLength: 2, maxLength: 160 });
    const existing = await this.campaignRepo.findByName(auth.tenantId, name);
    if (existing) {
      throw new ContextFenceError(
        ErrorCode.CONFLICT_DUPLICATE,
        "A campaign with this name already exists in the current workspace.",
      );
    }

    const created = await this.campaignRepo.create(auth.tenantId, {
      name,
      createdBy: auth.accountId,
      status: CampaignStatus.DRAFT,
    });

    await this.auditService.recordEvent(auth, {
      eventType: "CAMPAIGN_CREATED",
      entityType: "test_plan",
      entityId: created.id,
      payload: { name: created.name, status: created.status },
    });

    return {
      id: created.id,
      name: created.name,
      status: created.status,
      participantCount: 0,
      canaryCount: 0,
      updatedAt: created.updatedAt,
    };
  }

  async getCampaignDetails(auth: AuthContext, campaignId: string): Promise<CampaignDetails> {
    const validId = parseUuid(campaignId, "campaignId");
    const [campaign, callerParticipant] = await Promise.all([
      this.campaignRepo.findById(auth.tenantId, validId),
      this.participantRepo.findByAccountInCampaign(auth.tenantId, validId, auth.accountId),
    ]);

    const { role } = this.authPolicy.assertCampaignAccess(auth, campaign, callerParticipant);

    const [participants, canaries, expectations, latestCycle] = await Promise.all([
      this.participantRepo.listByCampaign(auth.tenantId, validId),
      this.canaryRepo.listByCampaign(auth.tenantId, validId),
      this.expectationRepo.listByCampaign(auth.tenantId, validId),
      this.cycleRepo.findLatestByCampaign(auth.tenantId, validId),
    ]);

    const runsInLatestCycle = latestCycle
      ? await this.runRepo.listByCycle(auth.tenantId, latestCycle.id)
      : [];
    const participantsWhoRan = new Set(runsInLatestCycle.map((run) => run.participantId));

    let activeCycleView: CycleSummaryView | undefined;
    let latestOutcome: OutcomeValue | undefined;
    if (latestCycle) {
      latestOutcome = await this.computeCycleOutcome(auth.tenantId, latestCycle.id);
      activeCycleView = {
        id: latestCycle.id,
        planId: latestCycle.planId,
        startedBy: latestCycle.startedBy,
        startedAt: latestCycle.startedAt,
        ...(latestCycle.completedAt ? { completedAt: latestCycle.completedAt } : {}),
        status: latestCycle.status,
        runCount: runsInLatestCycle.length,
        ...(latestOutcome ? { latestOutcome } : {}),
      };
    }

    const participantViews: ParticipantView[] = participants.map((p) => ({
      id: p.id,
      displayLabel: p.displayLabel,
      roleLabel: p.roleLabel,
      active: p.active,
      hasRunInActiveCycle: participantsWhoRan.has(p.id),
    }));

    const canaryViews: CanaryView[] = canaries.map((c) => ({
      id: c.id,
      label: c.label,
      provider: c.provider,
      externalObjectIdMasked: maskExternalObjectId(c.externalObjectId),
      ...(c.sourceUrl ? { sourceUrl: c.sourceUrl } : {}),
      active: c.active,
      isPositiveControl: Boolean(c.isPositiveControl),
      checkpointType: c.checkpointType,
      ...(c.lastConfirmedIndexAt ? { lastConfirmedIndexAt: c.lastConfirmedIndexAt } : {}),
      ...(c.checkpointActorAccountId
        ? { checkpointActorAccountId: c.checkpointActorAccountId }
        : {}),
    }));

    return {
      campaign: {
        id: campaign!.id,
        name: campaign!.name,
        status: campaign!.status,
        participantCount: participants.filter((p) => p.active).length,
        canaryCount: canaries.filter((c) => c.active).length,
        ...(latestOutcome ? { latestOutcome } : {}),
        updatedAt: campaign!.updatedAt,
      },
      role,
      ...(activeCycleView ? { activeCycle: activeCycleView } : {}),
      participants: participantViews,
      canaries: canaryViews,
      expectationCount: expectations.length,
    };
  }

  async updateCampaign(
    auth: AuthContext,
    input: { campaignId: string; name?: string; status?: CampaignStatusValue },
  ): Promise<CampaignSummary> {
    const campaignId = parseUuid(input.campaignId, "campaignId");
    const existing = await this.campaignRepo.findById(auth.tenantId, campaignId);
    this.authPolicy.assertCampaignAdmin(auth, existing);

    const patch: { name?: string; status?: CampaignStatusValue } = {};
    if (input.name !== undefined) {
      patch.name = parseRequiredString(input.name, "name", { minLength: 2, maxLength: 160 });
    }
    if (input.status !== undefined) {
      if (!isEnumValue(CampaignStatus, input.status)) {
        throw new InputValidationError("Invalid campaign status", [
          { field: "status", message: "Must be DRAFT, ACTIVE, or ARCHIVED" },
        ]);
      }
      patch.status = input.status;
    }

    if (patch.name === undefined && patch.status === undefined) {
      throw new InputValidationError("At least one field must be provided to updateCampaign");
    }

    const updated = await this.campaignRepo.update(auth.tenantId, campaignId, patch);
    if (!updated) {
      throw new ContextFenceError(ErrorCode.CAMPAIGN_NOT_FOUND);
    }

    await this.auditService.recordEvent(auth, {
      eventType: "CAMPAIGN_UPDATED",
      entityType: "test_plan",
      entityId: campaignId,
      payload: {
        ...(patch.name ? { name: patch.name } : {}),
        ...(patch.status ? { status: patch.status } : {}),
      },
    });

    const [participants, canaries] = await Promise.all([
      this.participantRepo.listActiveByCampaign(auth.tenantId, campaignId),
      this.canaryRepo.listActiveByCampaign(auth.tenantId, campaignId),
    ]);

    return {
      id: updated.id,
      name: updated.name,
      status: updated.status,
      participantCount: participants.length,
      canaryCount: canaries.length,
      updatedAt: updated.updatedAt,
    };
  }

  async archiveCampaign(auth: AuthContext, campaignId: string): Promise<CampaignSummary> {
    const summary = await this.updateCampaign(auth, {
      campaignId,
      status: CampaignStatus.ARCHIVED,
    });
    await this.auditService.recordEvent(auth, {
      eventType: "CAMPAIGN_ARCHIVED",
      entityType: "test_plan",
      entityId: campaignId,
    });
    return summary;
  }

  async listParticipants(auth: AuthContext, campaignId: string): Promise<ParticipantView[]> {
    const validId = parseUuid(campaignId, "campaignId");
    const [campaign, callerParticipant] = await Promise.all([
      this.campaignRepo.findById(auth.tenantId, validId),
      this.participantRepo.findByAccountInCampaign(auth.tenantId, validId, auth.accountId),
    ]);

    this.authPolicy.assertCampaignAccess(auth, campaign, callerParticipant);

    const [participants, latestCycle] = await Promise.all([
      this.participantRepo.listByCampaign(auth.tenantId, validId),
      this.cycleRepo.findLatestByCampaign(auth.tenantId, validId),
    ]);

    const runs = latestCycle ? await this.runRepo.listByCycle(auth.tenantId, latestCycle.id) : [];
    const ranSet = new Set(runs.map((r) => r.participantId));

    return participants.map((p) => ({
      id: p.id,
      displayLabel: p.displayLabel,
      roleLabel: p.roleLabel,
      active: p.active,
      hasRunInActiveCycle: ranSet.has(p.id),
    }));
  }

  async addParticipant(
    auth: AuthContext,
    input: { campaignId: string; accountId: string; displayLabel: string; roleLabel: string },
  ): Promise<ParticipantView> {
    const campaignId = parseUuid(input.campaignId, "campaignId");
    const accountId = parseRequiredString(input.accountId, "accountId", {
      minLength: 4,
      maxLength: 255,
    });
    const displayLabel = parseRequiredString(input.displayLabel, "displayLabel", {
      minLength: 1,
      maxLength: 160,
    });
    const roleLabel = parseRequiredString(input.roleLabel, "roleLabel", {
      minLength: 1,
      maxLength: 80,
    });

    const campaign = await this.campaignRepo.findById(auth.tenantId, campaignId);
    this.authPolicy.assertCampaignAdmin(auth, campaign);

    const existing = await this.participantRepo.findByAccountInCampaign(
      auth.tenantId,
      campaignId,
      accountId,
    );
    if (existing) {
      throw new ContextFenceError(
        ErrorCode.CONFLICT_DUPLICATE,
        "This Atlassian account is already registered as a participant in the campaign.",
      );
    }

    const created = await this.participantRepo.create(auth.tenantId, {
      planId: campaignId,
      accountId,
      displayLabel,
      roleLabel,
    });

    await this.auditService.recordEvent(auth, {
      eventType: "PARTICIPANT_ADDED",
      entityType: "test_participant",
      entityId: created.id,
      payload: { campaignId, participantAccountId: accountId, displayLabel },
    });

    return {
      id: created.id,
      displayLabel: created.displayLabel,
      roleLabel: created.roleLabel,
      active: created.active,
      hasRunInActiveCycle: false,
    };
  }

  async deactivateParticipant(
    auth: AuthContext,
    input: { campaignId: string; participantId: string },
  ): Promise<ParticipantView> {
    const campaignId = parseUuid(input.campaignId, "campaignId");
    const participantId = parseUuid(input.participantId, "participantId");

    const campaign = await this.campaignRepo.findById(auth.tenantId, campaignId);
    this.authPolicy.assertCampaignAdmin(auth, campaign);

    const existing = await this.participantRepo.findById(auth.tenantId, participantId);
    this.authPolicy.assertEntityInCampaign(
      auth,
      campaignId,
      existing,
      ErrorCode.PARTICIPANT_NOT_FOUND,
    );

    const updated = await this.participantRepo.setActive(
      auth.tenantId,
      campaignId,
      participantId,
      false,
    );
    if (!updated) {
      throw new ContextFenceError(ErrorCode.PARTICIPANT_NOT_FOUND);
    }

    await this.auditService.recordEvent(auth, {
      eventType: "PARTICIPANT_DEACTIVATED",
      entityType: "test_participant",
      entityId: updated.id,
      payload: { campaignId },
    });

    return {
      id: updated.id,
      displayLabel: updated.displayLabel,
      roleLabel: updated.roleLabel,
      active: updated.active,
      hasRunInActiveCycle: false,
    };
  }

  async getVisibilityMatrix(auth: AuthContext, campaignId: string): Promise<VisibilityCell[]> {
    const validId = parseUuid(campaignId, "campaignId");
    const [campaign, callerParticipant] = await Promise.all([
      this.campaignRepo.findById(auth.tenantId, validId),
      this.participantRepo.findByAccountInCampaign(auth.tenantId, validId, auth.accountId),
    ]);

    this.authPolicy.assertCampaignAccess(auth, campaign, callerParticipant);

    const expectations = await this.expectationRepo.listByCampaign(auth.tenantId, validId);
    return expectations.map((e) => ({
      participantId: e.participantId,
      canaryId: e.canaryId,
      expectedVisible: e.expectedVisible,
    }));
  }

  async saveVisibilityMatrix(
    auth: AuthContext,
    input: { campaignId: string; expectations: VisibilityCell[] },
  ): Promise<VisibilityCell[]> {
    const campaignId = parseUuid(input.campaignId, "campaignId");
    const campaign = await this.campaignRepo.findById(auth.tenantId, campaignId);
    this.authPolicy.assertCampaignAdmin(auth, campaign);

    if (!Array.isArray(input.expectations)) {
      throw new InputValidationError("expectations must be an array", [
        { field: "expectations", message: "Expected an array of matrix cells" },
      ]);
    }

    const [activeParticipants, activeCanaries] = await Promise.all([
      this.participantRepo.listActiveByCampaign(auth.tenantId, campaignId),
      this.canaryRepo.listActiveByCampaign(auth.tenantId, campaignId),
    ]);

    if (activeParticipants.length === 0 || activeCanaries.length === 0) {
      throw new InputValidationError(
        "At least one active participant and one active canary are required before saving the matrix.",
      );
    }

    const activeParticipantIds = new Set(activeParticipants.map((p) => p.id));
    const activeCanaryIds = new Set(activeCanaries.map((c) => c.id));
    const seenPairs = new Set<string>();
    const normalizedCells: VisibilityCell[] = [];

    for (const cell of input.expectations) {
      const participantId = parseUuid(cell?.participantId, "participantId");
      const canaryId = parseUuid(cell?.canaryId, "canaryId");
      const expectedVisible = parseBoolean(cell?.expectedVisible, "expectedVisible");

      if (!activeParticipantIds.has(participantId)) {
        throw new ContextFenceError(ErrorCode.PARTICIPANT_NOT_FOUND);
      }
      if (!activeCanaryIds.has(canaryId)) {
        throw new ContextFenceError(ErrorCode.CANARY_NOT_REGISTERED);
      }

      const key = `${participantId}::${canaryId}`;
      if (seenPairs.has(key)) {
        throw new InputValidationError("Duplicate participant/canary cell in visibility matrix", [
          { field: "expectations", message: "Duplicate matrix cell" },
        ]);
      }
      seenPairs.add(key);
      normalizedCells.push({ participantId, canaryId, expectedVisible });
    }

    const requiredCount = activeParticipants.length * activeCanaries.length;
    if (normalizedCells.length !== requiredCount) {
      throw new InputValidationError(
        `All ${requiredCount} participant × canary visibility expectations must be specified explicitly.`,
        [
          {
            field: "expectations",
            message: `Expected ${requiredCount} explicit cells, received ${normalizedCells.length}`,
          },
        ],
      );
    }

    const saved = await this.expectationRepo.replaceMatrix(
      auth.tenantId,
      campaignId,
      normalizedCells,
    );

    if (campaign!.status === CampaignStatus.DRAFT) {
      await this.campaignRepo.update(auth.tenantId, campaignId, { status: CampaignStatus.ACTIVE });
    }

    await this.auditService.recordEvent(auth, {
      eventType: "VISIBILITY_MATRIX_SAVED",
      entityType: "test_plan",
      entityId: campaignId,
      payload: { cellCount: saved.length },
    });

    return saved.map((e) => ({
      participantId: e.participantId,
      canaryId: e.canaryId,
      expectedVisible: e.expectedVisible,
    }));
  }

  private async computeCycleOutcome(
    tenantId: string,
    cycleId: string,
  ): Promise<OutcomeValue | undefined> {
    const runs = await this.runRepo.listByCycle(tenantId, cycleId);
    if (runs.length === 0) {
      return undefined;
    }

    const resultLists = await Promise.all(
      runs.map((run) => this.resultRepo.listByRun(tenantId, run.id)),
    );
    const flatResults = resultLists.flat();
    if (flatResults.length === 0) {
      return undefined;
    }

    return summarizeResultsOutcome(flatResults);
  }
}
