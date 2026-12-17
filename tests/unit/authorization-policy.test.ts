import { describe, expect, it } from "vitest";
import { ContextFenceError, ErrorCode } from "../../src/domain/errors";
import type { AuthContext, TestParticipant, TestPlan, TestRun } from "../../src/domain/types";
import { AuthorizationPolicy } from "../../src/services/auth-context.service";

const policy = new AuthorizationPolicy();

const tenantA = "tenant-a";
const tenantB = "tenant-b";

const adminAuth: AuthContext = {
  accountId: "acc-admin",
  tenantId: tenantA,
  environmentId: "env-1",
};

const financeAuth: AuthContext = {
  accountId: "acc-finance",
  tenantId: tenantA,
  environmentId: "env-1",
};

const engAuth: AuthContext = {
  accountId: "acc-eng",
  tenantId: tenantA,
  environmentId: "env-1",
};

const otherTenantAdminAuth: AuthContext = {
  accountId: "acc-admin",
  tenantId: tenantB,
  environmentId: "env-1",
};

const campaign: TestPlan = {
  id: "plan-1",
  tenantId: tenantA,
  name: "Finance Knowledge Visibility",
  status: "ACTIVE",
  createdBy: "acc-admin",
  createdAt: "2026-12-11T10:00:00.000Z",
  updatedAt: "2026-12-11T10:00:00.000Z",
};

const financeParticipant: TestParticipant = {
  id: "part-fin",
  tenantId: tenantA,
  planId: "plan-1",
  accountId: "acc-finance",
  displayLabel: "Finance",
  // Even if roleLabel contains "Admin", persisted ownership dictates authorization.
  roleLabel: "Admin impersonation test label",
  active: true,
  createdAt: "2026-12-11T10:00:00.000Z",
  updatedAt: "2026-12-11T10:00:00.000Z",
};

const financeRun: TestRun = {
  id: "run-fin-1",
  tenantId: tenantA,
  cycleId: "cycle-1",
  participantId: "part-fin",
  authenticatedAccountId: "acc-finance",
  queryKeyVersion: "twg-v1",
  requestTime: "2026-12-11T10:05:00.000Z",
  status: "COMPLETED",
};

describe("AuthorizationPolicy", () => {
  it("allows campaign creator admin actions within same tenant and blocks cross-tenant or participant admins", () => {
    expect(policy.assertCampaignAdmin(adminAuth, campaign).id).toBe("plan-1");

    expect(() => policy.assertCampaignAdmin(financeAuth, campaign)).toThrowError(
      new ContextFenceError(ErrorCode.FORBIDDEN_ADMIN_ONLY),
    );

    expect(() => policy.assertCampaignAdmin(otherTenantAdminAuth, campaign)).toThrowError(
      new ContextFenceError(ErrorCode.TENANT_SCOPE_VIOLATION),
    );
  });

  it("grants campaign access to creator admin and active assigned participants only", () => {
    expect(policy.assertCampaignAccess(adminAuth, campaign, null).role).toBe("ADMIN");
    expect(policy.assertCampaignAccess(financeAuth, campaign, financeParticipant).role).toBe(
      "PARTICIPANT",
    );

    expect(() =>
      policy.assertCampaignAccess(financeAuth, campaign, { ...financeParticipant, active: false }),
    ).toThrowError(new ContextFenceError(ErrorCode.NOT_ASSIGNED_TO_CAMPAIGN));

    expect(() => policy.assertCampaignAccess(engAuth, campaign, null)).toThrowError(
      new ContextFenceError(ErrorCode.NOT_ASSIGNED_TO_CAMPAIGN),
    );
  });

  it("blocks executing another participant's run even for an admin", () => {
    expect(
      policy.assertParticipantExecutionAllowed(financeAuth, campaign, financeParticipant)
        .participant.id,
    ).toBe("part-fin");

    expect(() =>
      policy.assertParticipantExecutionAllowed(adminAuth, campaign, financeParticipant),
    ).toThrowError(new ContextFenceError(ErrorCode.NOT_ASSIGNED_TO_CAMPAIGN));

    expect(() =>
      policy.assertParticipantExecutionAllowed(engAuth, campaign, financeParticipant),
    ).toThrowError(new ContextFenceError(ErrorCode.NOT_ASSIGNED_TO_CAMPAIGN));
  });

  it("permits run evidence view only to own participant or campaign admin within tenant", () => {
    expect(policy.assertRunEvidenceAccess(financeAuth, campaign, financeRun).run.id).toBe(
      "run-fin-1",
    );
    expect(policy.assertRunEvidenceAccess(adminAuth, campaign, financeRun).run.id).toBe(
      "run-fin-1",
    );

    expect(() => policy.assertRunEvidenceAccess(engAuth, campaign, financeRun)).toThrowError(
      ContextFenceError,
    );
    expect(() =>
      policy.assertRunEvidenceAccess(otherTenantAdminAuth, campaign, financeRun),
    ).toThrowError(new ContextFenceError(ErrorCode.TENANT_SCOPE_VIOLATION));
  });

  it("rejects entities linked to another campaign or tenant", () => {
    expect(() =>
      policy.assertEntityInCampaign(
        adminAuth,
        "plan-1",
        { tenantId: tenantA, planId: "plan-2" },
        ErrorCode.CANARY_NOT_REGISTERED,
      ),
    ).toThrowError(new ContextFenceError(ErrorCode.TENANT_SCOPE_VIOLATION));
  });
});
