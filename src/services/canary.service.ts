import { CheckpointType, isEnumValue } from "../domain/enums";
import { ContextFenceError, ErrorCode } from "../domain/errors";
import type { AuthContext, CanaryDocument, CanaryView, CheckpointTypeValue } from "../domain/types";
import {
  InputValidationError,
  maskExternalObjectId,
  parseBoolean,
  parseIsoTimestamp,
  parseRequiredString,
  parseSafeHttpUrl,
  parseUuid,
} from "../domain/validation";
import { CampaignRepository } from "../repositories/campaign.repository";
import { CanaryRepository } from "../repositories/canary.repository";
import { ParticipantRepository } from "../repositories/participant.repository";
import { nowUtcIso } from "../shared/time";
import { AuditService } from "./audit.service";
import { AuthorizationPolicy } from "./auth-context.service";

function toCanaryView(canary: CanaryDocument): CanaryView {
  return {
    id: canary.id,
    label: canary.label,
    provider: canary.provider,
    externalObjectIdMasked: maskExternalObjectId(canary.externalObjectId),
    ...(canary.sourceUrl ? { sourceUrl: canary.sourceUrl } : {}),
    active: canary.active,
    isPositiveControl: Boolean(canary.isPositiveControl),
    checkpointType: canary.checkpointType,
    ...(canary.lastConfirmedIndexAt ? { lastConfirmedIndexAt: canary.lastConfirmedIndexAt } : {}),
    ...(canary.checkpointActorAccountId
      ? { checkpointActorAccountId: canary.checkpointActorAccountId }
      : {}),
  };
}

export class CanaryService {
  private readonly campaignRepo: CampaignRepository;
  private readonly canaryRepo: CanaryRepository;
  private readonly participantRepo: ParticipantRepository;
  private readonly auditService: AuditService;
  private readonly authPolicy: AuthorizationPolicy;

  constructor(deps?: {
    campaignRepo?: CampaignRepository;
    canaryRepo?: CanaryRepository;
    participantRepo?: ParticipantRepository;
    auditService?: AuditService;
    authPolicy?: AuthorizationPolicy;
  }) {
    this.campaignRepo = deps?.campaignRepo ?? new CampaignRepository();
    this.canaryRepo = deps?.canaryRepo ?? new CanaryRepository();
    this.participantRepo = deps?.participantRepo ?? new ParticipantRepository();
    this.authPolicy = deps?.authPolicy ?? new AuthorizationPolicy();
    this.auditService =
      deps?.auditService ??
      new AuditService({
        campaignRepo: this.campaignRepo,
        canaryRepo: this.canaryRepo,
        participantRepo: this.participantRepo,
        authPolicy: this.authPolicy,
      });
  }

  async listCanaries(auth: AuthContext, campaignId: string): Promise<CanaryView[]> {
    const validId = parseUuid(campaignId, "campaignId");
    const [campaign, callerParticipant] = await Promise.all([
      this.campaignRepo.findById(auth.tenantId, validId),
      this.participantRepo.findByAccountInCampaign(auth.tenantId, validId, auth.accountId),
    ]);

    this.authPolicy.assertCampaignAccess(auth, campaign, callerParticipant);
    const canaries = await this.canaryRepo.listByCampaign(auth.tenantId, validId);
    return canaries.map(toCanaryView);
  }

  async registerCanary(
    auth: AuthContext,
    input: {
      campaignId: string;
      provider: string;
      externalObjectId: string;
      label: string;
      sourceUrl?: string;
      isPositiveControl?: boolean;
      checkpointType?: CheckpointTypeValue;
      lastConfirmedIndexAt?: string;
    },
  ): Promise<CanaryView> {
    const campaignId = parseUuid(input.campaignId, "campaignId");
    const provider = parseRequiredString(input.provider, "provider", {
      minLength: 2,
      maxLength: 80,
    });
    const externalObjectId = parseRequiredString(input.externalObjectId, "externalObjectId", {
      minLength: 1,
      maxLength: 512,
    });
    const label = parseRequiredString(input.label, "label", {
      minLength: 1,
      maxLength: 160,
    });
    const sourceUrl = parseSafeHttpUrl(input.sourceUrl, "sourceUrl");
    const isPositiveControl =
      input.isPositiveControl !== undefined
        ? parseBoolean(input.isPositiveControl, "isPositiveControl")
        : false;

    const campaign = await this.campaignRepo.findById(auth.tenantId, campaignId);
    this.authPolicy.assertCampaignAdmin(auth, campaign);

    const existing = await this.canaryRepo.findByExternalId(
      auth.tenantId,
      campaignId,
      provider,
      externalObjectId,
    );
    if (existing) {
      throw new ContextFenceError(
        ErrorCode.CONFLICT_DUPLICATE,
        "This external document is already registered as a canary in this campaign.",
      );
    }

    let checkpointType: CheckpointTypeValue = CheckpointType.UNKNOWN;
    let lastConfirmedIndexAt: string | undefined;
    let checkpointActorAccountId: string | undefined;

    if (input.checkpointType !== undefined) {
      if (!isEnumValue(CheckpointType, input.checkpointType)) {
        throw new InputValidationError("Invalid checkpointType");
      }
      // Admin registrations cannot claim SYSTEM_VERIFIED without an external verifier.
      if (input.checkpointType === CheckpointType.SYSTEM_VERIFIED) {
        throw new InputValidationError(
          "Manual registration cannot assert SYSTEM_VERIFIED; use ADMIN_ATTESTED or UNKNOWN.",
        );
      }
      checkpointType = input.checkpointType;
      if (checkpointType === CheckpointType.ADMIN_ATTESTED) {
        lastConfirmedIndexAt = input.lastConfirmedIndexAt
          ? parseIsoTimestamp(input.lastConfirmedIndexAt, "lastConfirmedIndexAt")
          : nowUtcIso();
        checkpointActorAccountId = auth.accountId;
      }
    }

    const created = await this.canaryRepo.create(auth.tenantId, {
      planId: campaignId,
      provider,
      externalObjectId,
      label,
      ...(sourceUrl ? { sourceUrl } : {}),
      isPositiveControl,
      checkpointType,
      ...(lastConfirmedIndexAt ? { lastConfirmedIndexAt } : {}),
      ...(checkpointActorAccountId ? { checkpointActorAccountId } : {}),
    });

    await this.auditService.recordEvent(auth, {
      eventType: "CANARY_REGISTERED",
      entityType: "canary_document",
      entityId: created.id,
      payload: {
        campaignId,
        provider,
        externalObjectIdMasked: maskExternalObjectId(externalObjectId),
        isPositiveControl,
        checkpointType,
      },
    });

    return toCanaryView(created);
  }

  async updateCanary(
    auth: AuthContext,
    input: {
      campaignId: string;
      canaryId: string;
      confirmedAt?: string;
      isPositiveControl?: boolean;
    },
  ): Promise<CanaryView> {
    const campaignId = parseUuid(input.campaignId, "campaignId");
    const canaryId = parseUuid(input.canaryId, "canaryId");

    const campaign = await this.campaignRepo.findById(auth.tenantId, campaignId);
    this.authPolicy.assertCampaignAdmin(auth, campaign);

    const existing = await this.canaryRepo.findById(auth.tenantId, canaryId);
    this.authPolicy.assertEntityInCampaign(
      auth,
      campaignId,
      existing,
      ErrorCode.CANARY_NOT_REGISTERED,
    );

    const lastConfirmedIndexAt = input.confirmedAt
      ? parseIsoTimestamp(input.confirmedAt, "confirmedAt")
      : nowUtcIso();
    const isPositiveControl =
      input.isPositiveControl !== undefined
        ? parseBoolean(input.isPositiveControl, "isPositiveControl")
        : existing!.isPositiveControl;

    // Manual confirmation by an admin is strictly recorded as ADMIN_ATTESTED with actor + timestamp.
    const updated = await this.canaryRepo.updateCheckpoint(auth.tenantId, campaignId, canaryId, {
      checkpointType: CheckpointType.ADMIN_ATTESTED,
      lastConfirmedIndexAt,
      checkpointActorAccountId: auth.accountId,
      isPositiveControl,
    });

    if (!updated) {
      throw new ContextFenceError(ErrorCode.CANARY_NOT_REGISTERED);
    }

    await this.auditService.recordEvent(auth, {
      eventType: "CANARY_CHECKPOINT_ATTESTED",
      entityType: "canary_document",
      entityId: updated.id,
      payload: {
        campaignId,
        checkpointType: CheckpointType.ADMIN_ATTESTED,
        lastConfirmedIndexAt,
        actorAccountId: auth.accountId,
      },
    });

    return toCanaryView(updated);
  }

  async deactivateCanary(
    auth: AuthContext,
    input: { campaignId: string; canaryId: string },
  ): Promise<CanaryView> {
    const campaignId = parseUuid(input.campaignId, "campaignId");
    const canaryId = parseUuid(input.canaryId, "canaryId");

    const campaign = await this.campaignRepo.findById(auth.tenantId, campaignId);
    this.authPolicy.assertCampaignAdmin(auth, campaign);

    const existing = await this.canaryRepo.findById(auth.tenantId, canaryId);
    this.authPolicy.assertEntityInCampaign(
      auth,
      campaignId,
      existing,
      ErrorCode.CANARY_NOT_REGISTERED,
    );

    const updated = await this.canaryRepo.setActive(auth.tenantId, campaignId, canaryId, false);
    if (!updated) {
      throw new ContextFenceError(ErrorCode.CANARY_NOT_REGISTERED);
    }

    await this.auditService.recordEvent(auth, {
      eventType: "CANARY_DEACTIVATED",
      entityType: "canary_document",
      entityId: updated.id,
      payload: { campaignId },
    });

    return toCanaryView(updated);
  }
}
