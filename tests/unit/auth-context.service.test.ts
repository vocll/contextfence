import type { AppContext } from "@forge/api";
import { describe, expect, it } from "vitest";
import { ContextFenceError, ErrorCode } from "../../src/domain/errors";
import { AuthContextService } from "../../src/services/auth-context.service";

function makeFakeAppContext(overrides: Partial<AppContext> = {}): AppContext {
  return {
    appAri: { appId: "app-1", toString: () => "ari:cloud:ecosystem::app/app-1" },
    appVersion: "1.0.0",
    environmentAri: {
      environmentId: "env-staging-123",
      toString: () => "ari:cloud:ecosystem::environment/app-1/env-staging-123",
    },
    environmentType: "STAGING",
    invocationId: "inv-1",
    invocationRemainingTimeInMillis: () => 25000,
    installationAri: {
      installationId: "inst-abc",
      toString: () => "ari:cloud:ecosystem::installation/inst-abc",
    },
    moduleKey: "contextfence-global-page",
    installation: {
      ari: {
        installationId: "inst-abc",
        toString: () => "ari:cloud:ecosystem::installation/inst-abc",
      },
      contexts: [
        { cloudId: "cloud-tenant-999", toString: () => "ari:cloud:jira::site/cloud-tenant-999" },
      ],
    },
    ...overrides,
  };
}

describe("AuthContextService", () => {
  it("extracts accountId, tenantId, and environmentId from trusted Forge runtime context", () => {
    const service = new AuthContextService({
      getAppContext: () => makeFakeAppContext(),
    });

    const auth = service.resolveAuthContext({
      context: {
        accountId: "user-finance-1",
        installContext: "ari:cloud:jira::site/ignored-when-app-context-has-cloudId",
      },
    });

    expect(auth).toEqual({
      accountId: "user-finance-1",
      tenantId: "cloud-tenant-999",
      environmentId: "env-staging-123",
      environmentType: "STAGING",
    });
  });

  it("ignores client-supplied cloudId when trusted appContext installation is available", () => {
    const service = new AuthContextService({
      getAppContext: () => makeFakeAppContext(),
    });

    const auth = service.resolveAuthContext({
      context: {
        accountId: "user-eng-2",
        cloudId: "spoofed-other-tenant",
      },
    });

    expect(auth.tenantId).toBe("cloud-tenant-999");
  });

  it("falls back to installContext when getAppContext is unavailable (unit/local resolver)", () => {
    const service = new AuthContextService({
      getAppContext: () => undefined,
    });

    const auth = service.resolveAuthContext({
      context: {
        accountId: "user-admin-1",
        installContext: "ari:cloud:jira::site/site-123",
        environmentId: "env-dev-1",
      },
    });

    expect(auth).toEqual({
      accountId: "user-admin-1",
      tenantId: "ari:cloud:jira::site/site-123",
      environmentId: "env-dev-1",
    });
  });

  it("throws AUTHENTICATION_REQUIRED when accountId is missing", () => {
    const service = new AuthContextService({
      getAppContext: () => makeFakeAppContext(),
    });

    expect(() =>
      service.resolveAuthContext({
        context: {},
      }),
    ).toThrowError(ContextFenceError);

    try {
      service.resolveAuthContext({ context: { accountId: "   " } });
    } catch (error) {
      expect(error).toBeInstanceOf(ContextFenceError);
      expect((error as ContextFenceError).code).toBe(ErrorCode.AUTHENTICATION_REQUIRED);
    }
  });

  it("throws TENANT_SCOPE_VIOLATION when no trusted tenant identifier exists", () => {
    const service = new AuthContextService({
      getAppContext: () => undefined,
    });

    try {
      service.resolveAuthContext({ context: { accountId: "user-1" } });
      throw new Error("Expected TENANT_SCOPE_VIOLATION");
    } catch (error) {
      expect(error).toBeInstanceOf(ContextFenceError);
      expect((error as ContextFenceError).code).toBe(ErrorCode.TENANT_SCOPE_VIOLATION);
    }
  });
});
