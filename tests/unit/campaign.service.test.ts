import { describe, expect, it } from "vitest";
import { CampaignStatus, CheckpointType } from "../../src/domain/enums";
import { ContextFenceError, ErrorCode } from "../../src/domain/errors";
import type { AuthContext } from "../../src/domain/types";
import { InputValidationError } from "../../src/domain/validation";
import { AuditRepository } from "../../src/repositories/audit.repository";
import { CampaignRepository } from "../../src/repositories/campaign.repository";
import { CanaryRepository } from "../../src/repositories/canary.repository";
import { CycleRepository } from "../../src/repositories/cycle.repository";
import { ExpectationRepository } from "../../src/repositories/expectation.repository";
import { ParticipantRepository } from "../../src/repositories/participant.repository";
import { ResultRepository } from "../../src/repositories/result.repository";
import { RunRepository } from "../../src/repositories/run.repository";
import type { SqlExecutor, SqlParam } from "../../src/repositories/sql";
import { AuditService } from "../../src/services/audit.service";
import { CampaignService } from "../../src/services/campaign.service";

function makeInMemorySqlExecutor(): SqlExecutor {
  const db = {
    test_plan: [] as Array<Record<string, unknown>>,
    canary_document: [] as Array<Record<string, unknown>>,
    test_participant: [] as Array<Record<string, unknown>>,
    visibility_expectation: [] as Array<Record<string, unknown>>,
    test_cycle: [] as Array<Record<string, unknown>>,
    test_run: [] as Array<Record<string, unknown>>,
    test_result: [] as Array<Record<string, unknown>>,
    audit_event: [] as Array<Record<string, unknown>>,
  };

  return {
    async query<Row>(statement: string, params: SqlParam[] = []): Promise<Row[]> {
      if (statement.includes("FROM test_plan")) {
        const tenantId = params[0];
        if (statement.includes("AND id = ?")) {
          return db.test_plan.filter(
            (r) => r.tenant_id === tenantId && r.id === params[1],
          ) as Row[];
        }
        if (statement.includes("AND name = ?")) {
          return db.test_plan.filter(
            (r) => r.tenant_id === tenantId && r.name === params[1],
          ) as Row[];
        }
        return db.test_plan.filter((r) => r.tenant_id === tenantId) as Row[];
      }
      if (statement.includes("FROM test_participant")) {
        const tenantId = params[0];
        if (statement.includes("DISTINCT plan_id")) {
          return db.test_participant
            .filter((r) => r.tenant_id === tenantId && r.account_id === params[1] && r.active === 1)
            .map((r) => ({ plan_id: r.plan_id })) as Row[];
        }
        if (statement.includes("AND plan_id = ? AND account_id = ?")) {
          return db.test_participant.filter(
            (r) =>
              r.tenant_id === tenantId && r.plan_id === params[1] && r.account_id === params[2],
          ) as Row[];
        }
        if (statement.includes("AND id = ?")) {
          return db.test_participant.filter(
            (r) => r.tenant_id === tenantId && r.id === params[1],
          ) as Row[];
        }
        if (statement.includes("AND active = 1")) {
          return db.test_participant.filter(
            (r) => r.tenant_id === tenantId && r.plan_id === params[1] && r.active === 1,
          ) as Row[];
        }
        return db.test_participant.filter(
          (r) => r.tenant_id === tenantId && r.plan_id === params[1],
        ) as Row[];
      }
      if (statement.includes("FROM canary_document")) {
        const tenantId = params[0];
        if (statement.includes("AND active = 1")) {
          return db.canary_document.filter(
            (r) => r.tenant_id === tenantId && r.plan_id === params[1] && r.active === 1,
          ) as Row[];
        }
        return db.canary_document.filter(
          (r) => r.tenant_id === tenantId && r.plan_id === params[1],
        ) as Row[];
      }
      if (statement.includes("FROM visibility_expectation")) {
        return db.visibility_expectation.filter(
          (r) => r.tenant_id === params[0] && r.plan_id === params[1],
        ) as Row[];
      }
      if (statement.includes("FROM test_cycle")) {
        return db.test_cycle.filter(
          (r) => r.tenant_id === params[0] && r.plan_id === params[1],
        ) as Row[];
      }
      if (statement.includes("FROM audit_event")) {
        return db.audit_event.filter((r) => r.tenant_id === params[0]) as Row[];
      }
      return [];
    },
    async execute(statement: string, params: SqlParam[] = []) {
      if (statement.startsWith("INSERT INTO test_plan")) {
        db.test_plan.push({
          id: params[0],
          tenant_id: params[1],
          name: params[2],
          status: params[3],
          created_by: params[4],
          created_at: params[5],
          updated_at: params[6],
        });
      } else if (statement.startsWith("UPDATE test_plan")) {
        const id = params[params.length - 1];
        const tenantId = params[params.length - 2];
        const row = db.test_plan.find((r) => r.tenant_id === tenantId && r.id === id);
        if (row) {
          if (statement.includes("status = ?")) {
            row.status = params[statement.includes("name = ?") ? 1 : 0];
          }
          if (statement.includes("name = ?")) {
            row.name = params[0];
          }
        }
      } else if (statement.startsWith("INSERT INTO test_participant")) {
        db.test_participant.push({
          id: params[0],
          tenant_id: params[1],
          plan_id: params[2],
          account_id: params[3],
          display_label: params[4],
          role_label: params[5],
          active: params[6],
          created_at: params[7],
          updated_at: params[8],
        });
      } else if (statement.startsWith("INSERT INTO canary_document")) {
        db.canary_document.push({
          id: params[0],
          tenant_id: params[1],
          plan_id: params[2],
          provider: params[3],
          external_object_id: params[4],
          external_object_id_hash: params[5],
          label: params[6],
          source_url: params[7],
          active: params[8],
          is_positive_control: params[9],
          last_confirmed_index_at: params[10],
          checkpoint_type: params[11],
          checkpoint_actor_account_id: params[12],
          created_at: params[13],
          updated_at: params[14],
        });
      } else if (statement.startsWith("INSERT INTO visibility_expectation")) {
        db.visibility_expectation.push({
          id: params[0],
          tenant_id: params[1],
          plan_id: params[2],
          participant_id: params[3],
          canary_id: params[4],
          expected_visible: params[5],
          created_at: params[6],
          updated_at: params[7],
        });
      } else if (statement.startsWith("INSERT INTO audit_event")) {
        db.audit_event.push({
          id: params[0],
          tenant_id: params[1],
          actor_account_id: params[2],
          event_type: params[3],
          entity_type: params[4],
          entity_id: params[5],
          created_at: params[6],
          redacted_payload: params[7],
        });
      }
      return {
        affectedRows: 1,
        fieldCount: 0,
        info: "",
        insertId: 0,
        serverStatus: 0,
        warningStatus: 0,
      };
    },
  };
}

const adminAuth: AuthContext = {
  accountId: "acc-admin",
  tenantId: "tenant-1",
  environmentId: "env-1",
};

const financeAuth: AuthContext = {
  accountId: "acc-finance",
  tenantId: "tenant-1",
  environmentId: "env-1",
};

describe("CampaignService", () => {
  it("creates campaign, adds participants, validates full 3x2 visibility matrix, and records audit trail", async () => {
    const executor = makeInMemorySqlExecutor();
    const campaignRepo = new CampaignRepository(executor);
    const canaryRepo = new CanaryRepository(executor);
    const participantRepo = new ParticipantRepository(executor);
    const expectationRepo = new ExpectationRepository(executor);
    const cycleRepo = new CycleRepository(executor);
    const runRepo = new RunRepository(executor);
    const resultRepo = new ResultRepository(executor);
    const auditRepo = new AuditRepository(executor);
    const auditService = new AuditService({
      auditRepo,
      campaignRepo,
      canaryRepo,
      participantRepo,
      cycleRepo,
      runRepo,
    });

    const service = new CampaignService({
      campaignRepo,
      canaryRepo,
      participantRepo,
      expectationRepo,
      cycleRepo,
      runRepo,
      resultRepo,
      auditService,
    });

    const created = await service.createCampaign(adminAuth, {
      name: "  Finance Knowledge Visibility  ",
    });
    expect(created.name).toBe("Finance Knowledge Visibility");
    expect(created.status).toBe(CampaignStatus.DRAFT);

    const p1 = await service.addParticipant(adminAuth, {
      campaignId: created.id,
      accountId: "acc-finance",
      displayLabel: "Finance",
      roleLabel: "Finance tester",
    });
    const p2 = await service.addParticipant(adminAuth, {
      campaignId: created.id,
      accountId: "acc-eng",
      displayLabel: "Engineering",
      roleLabel: "Engineering tester",
    });

    const c1 = await canaryRepo.create(adminAuth.tenantId, {
      planId: created.id,
      provider: "sharepoint",
      externalObjectId: "ext-shared",
      label: "Company Handbook",
      isPositiveControl: true,
      checkpointType: CheckpointType.ADMIN_ATTESTED,
      lastConfirmedIndexAt: "2026-12-11T10:00:00.000Z",
      checkpointActorAccountId: adminAuth.accountId,
    });
    const c2 = await canaryRepo.create(adminAuth.tenantId, {
      planId: created.id,
      provider: "sharepoint",
      externalObjectId: "ext-fin",
      label: "FY2027 Finance Budget Planning",
      checkpointType: CheckpointType.ADMIN_ATTESTED,
      lastConfirmedIndexAt: "2026-12-11T10:00:00.000Z",
      checkpointActorAccountId: adminAuth.accountId,
    });
    const c3 = await canaryRepo.create(adminAuth.tenantId, {
      planId: created.id,
      provider: "sharepoint",
      externalObjectId: "ext-eng",
      label: "Engineering Architecture Notes",
      checkpointType: CheckpointType.ADMIN_ATTESTED,
      lastConfirmedIndexAt: "2026-12-11T10:00:00.000Z",
      checkpointActorAccountId: adminAuth.accountId,
    });

    // Incomplete matrix (only 5 of 6 cells) must fail validation.
    await expect(
      service.saveVisibilityMatrix(adminAuth, {
        campaignId: created.id,
        expectations: [
          { participantId: p1.id, canaryId: c1.id, expectedVisible: true },
          { participantId: p1.id, canaryId: c2.id, expectedVisible: true },
          { participantId: p1.id, canaryId: c3.id, expectedVisible: false },
          { participantId: p2.id, canaryId: c1.id, expectedVisible: true },
          { participantId: p2.id, canaryId: c2.id, expectedVisible: false },
        ],
      }),
    ).rejects.toThrow(InputValidationError);

    // Non-admin participant cannot save visibility matrix.
    await expect(
      service.saveVisibilityMatrix(financeAuth, {
        campaignId: created.id,
        expectations: [],
      }),
    ).rejects.toThrowError(new ContextFenceError(ErrorCode.FORBIDDEN_ADMIN_ONLY));

    // Full 6-cell matrix succeeds and activates campaign.
    const saved = await service.saveVisibilityMatrix(adminAuth, {
      campaignId: created.id,
      expectations: [
        { participantId: p1.id, canaryId: c1.id, expectedVisible: true },
        { participantId: p1.id, canaryId: c2.id, expectedVisible: true },
        { participantId: p1.id, canaryId: c3.id, expectedVisible: false },
        { participantId: p2.id, canaryId: c1.id, expectedVisible: true },
        { participantId: p2.id, canaryId: c2.id, expectedVisible: false },
        { participantId: p2.id, canaryId: c3.id, expectedVisible: true },
      ],
    });
    expect(saved).toHaveLength(6);

    const details = await service.getCampaignDetails(financeAuth, created.id);
    expect(details.role).toBe("PARTICIPANT");
    expect(details.campaign.status).toBe(CampaignStatus.ACTIVE);
    expect(details.expectationCount).toBe(6);

    const auditEvents = await auditService.getAuditHistory(adminAuth, created.id);
    expect(auditEvents.length).toBeGreaterThanOrEqual(4);
  });
});
