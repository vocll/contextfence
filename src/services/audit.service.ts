import type { AuditEventView, AuthContext } from "../domain/types";
import { AuditRepository } from "../repositories/audit.repository";
import { CampaignRepository } from "../repositories/campaign.repository";
import { CanaryRepository } from "../repositories/canary.repository";
import { CycleRepository } from "../repositories/cycle.repository";
import { ParticipantRepository } from "../repositories/participant.repository";
import { RunRepository } from "../repositories/run.repository";
import { AuthorizationPolicy } from "./auth-context.service";

export class AuditService {
  private readonly auditRepo: AuditRepository;
  private readonly campaignRepo: CampaignRepository;
  private readonly canaryRepo: CanaryRepository;
  private readonly participantRepo: ParticipantRepository;
  private readonly cycleRepo: CycleRepository;
  private readonly runRepo: RunRepository;
  private readonly authPolicy: AuthorizationPolicy;

  constructor(deps?: {
    auditRepo?: AuditRepository;
    campaignRepo?: CampaignRepository;
    canaryRepo?: CanaryRepository;
    participantRepo?: ParticipantRepository;
    cycleRepo?: CycleRepository;
    runRepo?: RunRepository;
    authPolicy?: AuthorizationPolicy;
  }) {
    this.auditRepo = deps?.auditRepo ?? new AuditRepository();
    this.campaignRepo = deps?.campaignRepo ?? new CampaignRepository();
    this.canaryRepo = deps?.canaryRepo ?? new CanaryRepository();
    this.participantRepo = deps?.participantRepo ?? new ParticipantRepository();
    this.cycleRepo = deps?.cycleRepo ?? new CycleRepository();
    this.runRepo = deps?.runRepo ?? new RunRepository();
    this.authPolicy = deps?.authPolicy ?? new AuthorizationPolicy();
  }

  async recordEvent(
    auth: AuthContext,
    input: {
      eventType: string;
      entityType: string;
      entityId: string;
      payload?: Record<string, unknown>;
    },
  ): Promise<void> {
    await this.auditRepo.record(auth.tenantId, {
      actorAccountId: auth.accountId,
      eventType: input.eventType,
      entityType: input.entityType,
      entityId: input.entityId,
      payload: input.payload,
    });
  }

  async getAuditHistory(auth: AuthContext, campaignId: string): Promise<AuditEventView[]> {
    const campaign = await this.campaignRepo.findById(auth.tenantId, campaignId);
    this.authPolicy.assertCampaignAdmin(auth, campaign);

    const [canaries, participants, cycles] = await Promise.all([
      this.canaryRepo.listByCampaign(auth.tenantId, campaignId),
      this.participantRepo.listByCampaign(auth.tenantId, campaignId),
      this.cycleRepo.listByCampaign(auth.tenantId, campaignId),
    ]);

    const runLists = await Promise.all(
      cycles.map((cycle) => this.runRepo.listByCycle(auth.tenantId, cycle.id)),
    );

    const entityIds: string[] = [
      campaignId,
      ...canaries.map((c) => c.id),
      ...participants.map((p) => p.id),
      ...cycles.map((c) => c.id),
      ...runLists.flat().map((r) => r.id),
    ];

    const events = await this.auditRepo.listByEntityIds(auth.tenantId, entityIds, 150);
    return events.map((event) => ({
      id: event.id,
      actorAccountId: event.actorAccountId,
      eventType: event.eventType,
      entityType: event.entityType,
      entityId: event.entityId,
      createdAt: event.createdAt,
      ...(event.redactedPayload ? { redactedPayload: event.redactedPayload } : {}),
    }));
  }
}
