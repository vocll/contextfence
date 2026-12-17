import { getAppContext, type AppContext } from "@forge/api";
import type { Request } from "@forge/resolver";
import { ContextFenceError, ErrorCode, type ErrorCodeValue } from "../domain/errors";
import type { AuthContext, TestParticipant, TestPlan, TestRun } from "../domain/types";

export interface RuntimeContextReader {
  getAppContext: () => AppContext | undefined;
}

const defaultRuntimeReader: RuntimeContextReader = {
  getAppContext: () => {
    try {
      return getAppContext();
    } catch {
      return undefined;
    }
  },
};

function asNonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function extractContextIdentifier(installation: unknown): string | undefined {
  if (typeof installation !== "object" || installation === null) {
    return undefined;
  }

  const record = installation as {
    contexts?: Array<{ cloudId?: unknown; workspaceId?: unknown; toString?: () => string }>;
    ari?: { installationId?: unknown; toString?: () => string };
  };

  if (Array.isArray(record.contexts) && record.contexts.length > 0) {
    const firstContext = record.contexts[0];
    if (firstContext) {
      const cloudId = asNonEmptyString(firstContext.cloudId);
      if (cloudId) {
        return cloudId;
      }
      const workspaceId = asNonEmptyString(firstContext.workspaceId);
      if (workspaceId) {
        return workspaceId;
      }
      if (typeof firstContext.toString === "function") {
        const str = asNonEmptyString(firstContext.toString());
        if (str && str !== "[object Object]") {
          return str;
        }
      }
    }
  }

  if (record.ari) {
    const installationId = asNonEmptyString(record.ari.installationId);
    if (installationId) {
      return installationId;
    }
    if (typeof record.ari.toString === "function") {
      const str = asNonEmptyString(record.ari.toString());
      if (str && str !== "[object Object]") {
        return str;
      }
    }
  }

  return undefined;
}

/**
 * Extracts caller identity and tenant installation scope strictly from trusted Forge runtime context.
 * Never reads identity, tenant, or impersonation values from request payloads.
 */
export class AuthContextService {
  private readonly runtimeReader: RuntimeContextReader;

  constructor(runtimeReader: RuntimeContextReader = defaultRuntimeReader) {
    this.runtimeReader = runtimeReader;
  }

  resolveAuthContext(request: Pick<Request<unknown>, "context">): AuthContext {
    const ctx = request.context ?? {};
    const appContext = this.runtimeReader.getAppContext();

    // @forge/resolver binds backendRuntimePayload.principal.accountId onto request.context.accountId.
    const accountId = asNonEmptyString(ctx.accountId);
    if (!accountId) {
      throw new ContextFenceError(ErrorCode.AUTHENTICATION_REQUIRED);
    }

    // Prefer backendRuntimePayload / Forge runtime fields over raw client context fields.
    const tenantId =
      extractContextIdentifier(appContext?.installation) ??
      asNonEmptyString(appContext?.installationAri?.installationId) ??
      extractContextIdentifier(ctx.installation) ??
      asNonEmptyString(ctx.installContext) ??
      asNonEmptyString(ctx.cloudId);

    if (!tenantId) {
      throw new ContextFenceError(
        ErrorCode.TENANT_SCOPE_VIOLATION,
        "Unable to verify a trusted tenant installation identifier.",
      );
    }

    const environmentId =
      asNonEmptyString(appContext?.environmentAri?.environmentId) ??
      asNonEmptyString(ctx.environmentId) ??
      "unknown";

    const environmentType =
      asNonEmptyString(appContext?.environmentType) ?? asNonEmptyString(ctx.environmentType);

    return {
      accountId,
      tenantId,
      environmentId,
      ...(environmentType ? { environmentType } : {}),
    };
  }
}

export class AuthorizationPolicy {
  assertTenantMatch(auth: AuthContext, resourceTenantId: string): void {
    if (resourceTenantId !== auth.tenantId) {
      throw new ContextFenceError(ErrorCode.TENANT_SCOPE_VIOLATION);
    }
  }

  isCampaignAdmin(auth: AuthContext, campaign: TestPlan): boolean {
    return campaign.tenantId === auth.tenantId && campaign.createdBy === auth.accountId;
  }

  assertCampaignAdmin(auth: AuthContext, campaign: TestPlan | null): TestPlan {
    if (!campaign) {
      throw new ContextFenceError(ErrorCode.CAMPAIGN_NOT_FOUND);
    }
    this.assertTenantMatch(auth, campaign.tenantId);
    if (campaign.createdBy !== auth.accountId) {
      throw new ContextFenceError(ErrorCode.FORBIDDEN_ADMIN_ONLY);
    }
    return campaign;
  }

  assertCampaignAccess(
    auth: AuthContext,
    campaign: TestPlan | null,
    participant: TestParticipant | null,
  ): { campaign: TestPlan; role: "ADMIN" | "PARTICIPANT" } {
    if (!campaign) {
      throw new ContextFenceError(ErrorCode.CAMPAIGN_NOT_FOUND);
    }
    this.assertTenantMatch(auth, campaign.tenantId);

    if (campaign.createdBy === auth.accountId) {
      return { campaign, role: "ADMIN" };
    }

    if (
      participant &&
      participant.tenantId === auth.tenantId &&
      participant.planId === campaign.id &&
      participant.accountId === auth.accountId &&
      participant.active
    ) {
      return { campaign, role: "PARTICIPANT" };
    }

    throw new ContextFenceError(ErrorCode.NOT_ASSIGNED_TO_CAMPAIGN);
  }

  assertParticipantExecutionAllowed(
    auth: AuthContext,
    campaign: TestPlan | null,
    participant: TestParticipant | null,
  ): { campaign: TestPlan; participant: TestParticipant } {
    if (!campaign) {
      throw new ContextFenceError(ErrorCode.CAMPAIGN_NOT_FOUND);
    }
    this.assertTenantMatch(auth, campaign.tenantId);

    if (!participant) {
      throw new ContextFenceError(ErrorCode.NOT_ASSIGNED_TO_CAMPAIGN);
    }
    this.assertTenantMatch(auth, participant.tenantId);

    if (
      participant.planId !== campaign.id ||
      participant.accountId !== auth.accountId ||
      !participant.active
    ) {
      throw new ContextFenceError(ErrorCode.NOT_ASSIGNED_TO_CAMPAIGN);
    }

    return { campaign, participant };
  }

  assertRunEvidenceAccess(
    auth: AuthContext,
    campaign: TestPlan | null,
    run: TestRun | null,
  ): { campaign: TestPlan; run: TestRun } {
    if (!campaign) {
      throw new ContextFenceError(ErrorCode.CAMPAIGN_NOT_FOUND);
    }
    this.assertTenantMatch(auth, campaign.tenantId);

    if (!run) {
      throw new ContextFenceError(ErrorCode.RUN_NOT_FOUND);
    }
    this.assertTenantMatch(auth, run.tenantId);

    const isAdmin = campaign.createdBy === auth.accountId;
    const isOwnRun = run.authenticatedAccountId === auth.accountId;
    if (!isAdmin && !isOwnRun) {
      throw new ContextFenceError(
        ErrorCode.NOT_ASSIGNED_TO_CAMPAIGN,
        "You can only view your own test run evidence unless you administer this campaign.",
      );
    }

    return { campaign, run };
  }

  assertEntityInCampaign<T extends { tenantId: string; planId?: string }>(
    auth: AuthContext,
    campaignId: string,
    entity: T | null,
    notFoundCode: ErrorCodeValue,
  ): T {
    if (!entity) {
      throw new ContextFenceError(notFoundCode);
    }
    this.assertTenantMatch(auth, entity.tenantId);
    if (entity.planId !== undefined && entity.planId !== campaignId) {
      throw new ContextFenceError(ErrorCode.TENANT_SCOPE_VIOLATION);
    }
    return entity;
  }
}
