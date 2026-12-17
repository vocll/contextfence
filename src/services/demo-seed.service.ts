import { CampaignStatus, CheckpointType } from "../domain/enums";
import { ContextFenceError, ErrorCode } from "../domain/errors";
import type { AuthContext, VisibilityCell } from "../domain/types";
import {
  InputValidationError,
  parseBoolean,
  parseRequiredString,
  parseSafeHttpUrl,
} from "../domain/validation";
import { AuditRepository } from "../repositories/audit.repository";
import { CampaignRepository } from "../repositories/campaign.repository";
import { CanaryRepository } from "../repositories/canary.repository";
import { ExpectationRepository } from "../repositories/expectation.repository";
import { ParticipantRepository } from "../repositories/participant.repository";
import { AuditService } from "./audit.service";

export interface DemoSeedParticipantConfig {
  accountId: string;
  displayLabel: string;
  roleLabel: string;
}

export interface DemoSeedCanaryConfig {
  id: string;
  label: string;
  provider: string;
  externalObjectId: string;
  sourceUrl?: string;
  isPositiveControl?: boolean;
}

export type DemoSeedExpectationTuple = [string, string, boolean];

export interface DemoSeedConfig {
  campaign: {
    name: string;
  };
  participants: DemoSeedParticipantConfig[];
  canaries: DemoSeedCanaryConfig[];
  expectations: DemoSeedExpectationTuple[];
}

export interface DemoSeedResult {
  campaignId: string;
  campaignName: string;
  createdCampaign: boolean;
  participantsCreated: number;
  participantsReused: number;
  canariesCreated: number;
  canariesReused: number;
  expectationCount: number;
}

const PLACEHOLDER_REGEX = /<[^>\n]+>/;
const FORBIDDEN_SEED_KEYS = [
  "cycles",
  "runs",
  "results",
  "test_cycle",
  "test_run",
  "test_result",
  "history",
] as const;

function assertNotPlaceholder(value: string, field: string): string {
  const trimmed = value.trim();
  if (
    PLACEHOLDER_REGEX.test(trimmed) ||
    trimmed.toUpperCase().includes("REPLACE_ME") ||
    trimmed.toUpperCase().startsWith("YOUR_")
  ) {
    throw new InputValidationError(`${field} still contains a placeholder value`, [
      { field, message: "Replace angle-bracket or template placeholders with real tenant IDs." },
    ]);
  }
  return trimmed;
}

export function assertDemoSeedEnvironmentAllowed(
  auth: AuthContext,
  env: Record<string, string | undefined> = process.env,
): void {
  if (auth.environmentType?.toUpperCase() === "PRODUCTION") {
    throw new ContextFenceError(
      ErrorCode.FORBIDDEN_ADMIN_ONLY,
      "Demo seeding is permanently disabled in production environments.",
    );
  }

  if (env.DEMO_SEED_ENABLED !== "true") {
    throw new ContextFenceError(
      ErrorCode.FORBIDDEN_ADMIN_ONLY,
      "Demo seeding is disabled unless DEMO_SEED_ENABLED equals 'true'.",
    );
  }

  const expectedTenant = env.DEMO_SEED_TENANT_ID?.trim();
  const expectedEnv = env.DEMO_SEED_ENVIRONMENT_ID?.trim();
  const expectedAdmin = env.DEMO_SEED_ADMIN_ACCOUNT_ID?.trim();

  if (!expectedTenant || auth.tenantId !== expectedTenant) {
    throw new ContextFenceError(
      ErrorCode.TENANT_SCOPE_VIOLATION,
      "Trusted Forge tenantId does not match DEMO_SEED_TENANT_ID.",
    );
  }

  if (!expectedEnv || auth.environmentId !== expectedEnv) {
    throw new ContextFenceError(
      ErrorCode.TENANT_SCOPE_VIOLATION,
      "Trusted Forge environmentId does not match DEMO_SEED_ENVIRONMENT_ID.",
    );
  }

  if (!expectedAdmin || auth.accountId !== expectedAdmin) {
    throw new ContextFenceError(
      ErrorCode.FORBIDDEN_ADMIN_ONLY,
      "Trusted caller accountId does not match DEMO_SEED_ADMIN_ACCOUNT_ID.",
    );
  }
}

export function validateDemoSeedPayload(raw: unknown): DemoSeedConfig {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new InputValidationError("Demo seed config must be a JSON object");
  }

  const obj = raw as Record<string, unknown>;
  for (const forbiddenKey of FORBIDDEN_SEED_KEYS) {
    if (forbiddenKey in obj) {
      throw new InputValidationError(
        `Seed config must not define synthetic execution history field "${forbiddenKey}"`,
      );
    }
  }

  const campaignObj = obj.campaign as Record<string, unknown> | undefined;
  const campaignName = assertNotPlaceholder(
    parseRequiredString(campaignObj?.name, "campaign.name", { minLength: 2, maxLength: 160 }),
    "campaign.name",
  );

  if (!Array.isArray(obj.participants) || obj.participants.length === 0) {
    throw new InputValidationError("participants must be a non-empty array");
  }
  const seenAccountIds = new Set<string>();
  const participants: DemoSeedParticipantConfig[] = obj.participants.map((item, idx) => {
    const p = (item ?? {}) as Record<string, unknown>;
    const accountId = assertNotPlaceholder(
      parseRequiredString(p.accountId, `participants[${idx}].accountId`, {
        minLength: 4,
        maxLength: 255,
      }),
      `participants[${idx}].accountId`,
    );
    if (seenAccountIds.has(accountId)) {
      throw new InputValidationError(`Duplicate participant accountId "${accountId}" in seed`);
    }
    seenAccountIds.add(accountId);

    const displayLabel = assertNotPlaceholder(
      parseRequiredString(p.displayLabel, `participants[${idx}].displayLabel`, {
        minLength: 1,
        maxLength: 160,
      }),
      `participants[${idx}].displayLabel`,
    );
    const roleLabel = assertNotPlaceholder(
      parseRequiredString(p.roleLabel, `participants[${idx}].roleLabel`, {
        minLength: 1,
        maxLength: 80,
      }),
      `participants[${idx}].roleLabel`,
    );
    return { accountId, displayLabel, roleLabel };
  });

  if (!Array.isArray(obj.canaries) || obj.canaries.length === 0) {
    throw new InputValidationError("canaries must be a non-empty array");
  }
  const seenCanaryKeys = new Set<string>();
  const seenProviderExt = new Set<string>();
  const canaries: DemoSeedCanaryConfig[] = obj.canaries.map((item, idx) => {
    const c = (item ?? {}) as Record<string, unknown>;
    const id = assertNotPlaceholder(
      parseRequiredString(c.id, `canaries[${idx}].id`, { minLength: 1, maxLength: 80 }),
      `canaries[${idx}].id`,
    );
    if (seenCanaryKeys.has(id)) {
      throw new InputValidationError(`Duplicate canary key "${id}" in seed`);
    }
    seenCanaryKeys.add(id);

    const label = assertNotPlaceholder(
      parseRequiredString(c.label, `canaries[${idx}].label`, { minLength: 1, maxLength: 160 }),
      `canaries[${idx}].label`,
    );
    const provider = assertNotPlaceholder(
      parseRequiredString(c.provider, `canaries[${idx}].provider`, {
        minLength: 2,
        maxLength: 80,
      }),
      `canaries[${idx}].provider`,
    );
    const externalObjectId = assertNotPlaceholder(
      parseRequiredString(c.externalObjectId, `canaries[${idx}].externalObjectId`, {
        minLength: 1,
        maxLength: 512,
      }),
      `canaries[${idx}].externalObjectId`,
    );

    const extKey = `${provider}::${externalObjectId}`;
    if (seenProviderExt.has(extKey)) {
      throw new InputValidationError(`Duplicate provider/externalObjectId "${extKey}" in seed`);
    }
    seenProviderExt.add(extKey);

    let sourceUrl: string | undefined;
    if (c.sourceUrl !== undefined && c.sourceUrl !== null && String(c.sourceUrl).trim() !== "") {
      const checked = assertNotPlaceholder(String(c.sourceUrl), `canaries[${idx}].sourceUrl`);
      sourceUrl = parseSafeHttpUrl(checked, `canaries[${idx}].sourceUrl`);
    }

    const isPositiveControl =
      c.isPositiveControl !== undefined
        ? parseBoolean(c.isPositiveControl, `canaries[${idx}].isPositiveControl`)
        : id === "ORG-SHARED-01";

    return {
      id,
      label,
      provider,
      externalObjectId,
      ...(sourceUrl ? { sourceUrl } : {}),
      isPositiveControl,
    };
  });

  if (!Array.isArray(obj.expectations)) {
    throw new InputValidationError("expectations must be an array");
  }
  const seenPairs = new Set<string>();
  const expectations: DemoSeedExpectationTuple[] = obj.expectations.map((entry, idx) => {
    if (!Array.isArray(entry) || entry.length !== 3) {
      throw new InputValidationError(
        `expectations[${idx}] must be [canaryKey, accountId, expectedVisible]`,
      );
    }
    const canaryKey = parseRequiredString(entry[0], `expectations[${idx}][0]`);
    const accountId = parseRequiredString(entry[1], `expectations[${idx}][1]`);
    const expectedVisible = parseBoolean(entry[2], `expectations[${idx}][2]`);

    if (!seenCanaryKeys.has(canaryKey)) {
      throw new InputValidationError(
        `expectations[${idx}] references unknown canary "${canaryKey}"`,
      );
    }
    if (!seenAccountIds.has(accountId)) {
      throw new InputValidationError(
        `expectations[${idx}] references unknown participant "${accountId}"`,
      );
    }

    const pair = `${canaryKey}::${accountId}`;
    if (seenPairs.has(pair)) {
      throw new InputValidationError(`Duplicate matrix expectation "${pair}" in seed`);
    }
    seenPairs.add(pair);
    return [canaryKey, accountId, expectedVisible];
  });

  const requiredPairs = participants.length * canaries.length;
  if (expectations.length !== requiredPairs) {
    throw new InputValidationError(
      `Seed expectations must specify all ${requiredPairs} canary × participant pairs; found ${expectations.length}.`,
    );
  }

  return {
    campaign: { name: campaignName },
    participants,
    canaries,
    expectations,
  };
}

/**
 * Configuration-only idempotent demo seed service.
 * Architecturally omits test_cycle, test_run, and test_result repositories so
 * synthetic execution history cannot be written.
 */
export class DemoSeedService {
  private readonly campaignRepo: CampaignRepository;
  private readonly canaryRepo: CanaryRepository;
  private readonly participantRepo: ParticipantRepository;
  private readonly expectationRepo: ExpectationRepository;
  private readonly auditService: AuditService;

  constructor(deps?: {
    campaignRepo?: CampaignRepository;
    canaryRepo?: CanaryRepository;
    participantRepo?: ParticipantRepository;
    expectationRepo?: ExpectationRepository;
    auditService?: AuditService;
  }) {
    this.campaignRepo = deps?.campaignRepo ?? new CampaignRepository();
    this.canaryRepo = deps?.canaryRepo ?? new CanaryRepository();
    this.participantRepo = deps?.participantRepo ?? new ParticipantRepository();
    this.expectationRepo = deps?.expectationRepo ?? new ExpectationRepository();
    this.auditService =
      deps?.auditService ??
      new AuditService({
        auditRepo: new AuditRepository(),
        campaignRepo: this.campaignRepo,
        canaryRepo: this.canaryRepo,
        participantRepo: this.participantRepo,
      });
  }

  async applySeed(
    auth: AuthContext,
    rawConfig: unknown,
    env: Record<string, string | undefined> = process.env,
  ): Promise<DemoSeedResult> {
    assertDemoSeedEnvironmentAllowed(auth, env);
    const config = validateDemoSeedPayload(rawConfig);

    let existingCampaign = await this.campaignRepo.findByName(auth.tenantId, config.campaign.name);
    let createdCampaign = false;
    if (!existingCampaign) {
      existingCampaign = await this.campaignRepo.create(auth.tenantId, {
        name: config.campaign.name,
        createdBy: auth.accountId,
        status: CampaignStatus.DRAFT,
      });
      createdCampaign = true;
    } else if (existingCampaign.createdBy !== auth.accountId) {
      throw new ContextFenceError(ErrorCode.FORBIDDEN_ADMIN_ONLY);
    }

    const participantIdByAccount = new Map<string, string>();
    let participantsCreated = 0;
    let participantsReused = 0;

    for (const p of config.participants) {
      const existing = await this.participantRepo.findByAccountInCampaign(
        auth.tenantId,
        existingCampaign.id,
        p.accountId,
      );
      if (existing) {
        if (!existing.active) {
          await this.participantRepo.setActive(
            auth.tenantId,
            existingCampaign.id,
            existing.id,
            true,
          );
        }
        participantIdByAccount.set(p.accountId, existing.id);
        participantsReused += 1;
      } else {
        const created = await this.participantRepo.create(auth.tenantId, {
          planId: existingCampaign.id,
          accountId: p.accountId,
          displayLabel: p.displayLabel,
          roleLabel: p.roleLabel,
        });
        participantIdByAccount.set(p.accountId, created.id);
        participantsCreated += 1;
      }
    }

    const canaryIdByKey = new Map<string, string>();
    let canariesCreated = 0;
    let canariesReused = 0;

    for (const c of config.canaries) {
      const existing = await this.canaryRepo.findByExternalId(
        auth.tenantId,
        existingCampaign.id,
        c.provider,
        c.externalObjectId,
      );
      if (existing) {
        if (!existing.active) {
          await this.canaryRepo.setActive(auth.tenantId, existingCampaign.id, existing.id, true);
        }
        canaryIdByKey.set(c.id, existing.id);
        canariesReused += 1;
      } else {
        const created = await this.canaryRepo.create(auth.tenantId, {
          planId: existingCampaign.id,
          provider: c.provider,
          externalObjectId: c.externalObjectId,
          label: c.label,
          ...(c.sourceUrl ? { sourceUrl: c.sourceUrl } : {}),
          isPositiveControl: Boolean(c.isPositiveControl),
          checkpointType: CheckpointType.UNKNOWN,
        });
        canaryIdByKey.set(c.id, created.id);
        canariesCreated += 1;
      }
    }

    const matrixCells: VisibilityCell[] = config.expectations.map(
      ([canaryKey, accountId, expectedVisible]) => ({
        canaryId: canaryIdByKey.get(canaryKey)!,
        participantId: participantIdByAccount.get(accountId)!,
        expectedVisible,
      }),
    );

    await this.expectationRepo.replaceMatrix(auth.tenantId, existingCampaign.id, matrixCells);

    if (existingCampaign.status === CampaignStatus.DRAFT) {
      await this.campaignRepo.update(auth.tenantId, existingCampaign.id, {
        status: CampaignStatus.ACTIVE,
      });
    }

    await this.auditService.recordEvent(auth, {
      eventType: "DEMO_SEED_APPLIED",
      entityType: "test_plan",
      entityId: existingCampaign.id,
      payload: {
        createdCampaign,
        participantsCreated,
        participantsReused,
        canariesCreated,
        canariesReused,
        expectationCount: matrixCells.length,
      },
    });

    return {
      campaignId: existingCampaign.id,
      campaignName: existingCampaign.name,
      createdCampaign,
      participantsCreated,
      participantsReused,
      canariesCreated,
      canariesReused,
      expectationCount: matrixCells.length,
    };
  }
}
