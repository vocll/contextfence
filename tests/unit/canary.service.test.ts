import { describe, expect, it } from "vitest";
import { CheckpointType } from "../../src/domain/enums";
import { ContextFenceError, ErrorCode } from "../../src/domain/errors";
import type { AuthContext } from "../../src/domain/types";
import { InputValidationError } from "../../src/domain/validation";
import { AuditRepository } from "../../src/repositories/audit.repository";
import { CampaignRepository } from "../../src/repositories/campaign.repository";
import { CanaryRepository } from "../../src/repositories/canary.repository";
import { CycleRepository } from "../../src/repositories/cycle.repository";
import { ParticipantRepository } from "../../src/repositories/participant.repository";
import { RunRepository } from "../../src/repositories/run.repository";
import type { SqlExecutor, SqlParam } from "../../src/repositories/sql";
import { AuditService } from "../../src/services/audit.service";
import { CanaryService } from "../../src/services/canary.service";

function makeCanaryTestExecutor(): SqlExecutor {
  const plans = [
    {
      id: "11111111-1111-4111-8111-111111111111",
      tenant_id: "tenant-1",
      name: "Finance Knowledge Visibility",
      status: "DRAFT",
      created_by: "acc-admin",
      created_at: "2026-12-11 10:00:00.000",
      updated_at: "2026-12-11 10:00:00.000",
    },
  ];
  const canaries: Array<Record<string, unknown>> = [];
  const audits: Array<Record<string, unknown>> = [];

  return {
    async query<Row>(statement: string, params: SqlParam[] = []): Promise<Row[]> {
      if (statement.includes("FROM test_plan")) {
        return plans.filter((p) => p.tenant_id === params[0] && p.id === params[1]) as Row[];
      }
      if (statement.includes("FROM canary_document")) {
        if (statement.includes("AND external_object_id_hash = ?")) {
          return canaries.filter(
            (c) =>
              c.tenant_id === params[0] &&
              c.plan_id === params[1] &&
              c.provider === params[2] &&
              c.external_object_id_hash === params[3],
          ) as Row[];
        }
        if (statement.includes("WHERE tenant_id = ? AND id = ?")) {
          return canaries.filter((c) => c.tenant_id === params[0] && c.id === params[1]) as Row[];
        }
        return canaries.filter(
          (c) => c.tenant_id === params[0] && c.plan_id === params[1],
        ) as Row[];
      }
      if (statement.includes("FROM audit_event")) {
        return audits as Row[];
      }
      return [];
    },
    async execute(statement: string, params: SqlParam[] = []) {
      if (statement.startsWith("INSERT INTO canary_document")) {
        canaries.push({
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
      } else if (statement.startsWith("UPDATE canary_document SET checkpoint_type")) {
        const row = canaries.find(
          (c) => c.tenant_id === params[5] && c.plan_id === params[6] && c.id === params[7],
        );
        if (row) {
          row.checkpoint_type = params[0];
          row.last_confirmed_index_at = params[1];
          row.checkpoint_actor_account_id = params[2];
          row.is_positive_control = params[3];
        }
      } else if (statement.startsWith("UPDATE canary_document")) {
        const row = canaries.find(
          (c) => c.tenant_id === params[2] && c.plan_id === params[3] && c.id === params[4],
        );
        if (row) {
          row.active = params[0];
        }
      } else if (statement.startsWith("INSERT INTO audit_event")) {
        audits.push({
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

const planId = "11111111-1111-4111-8111-111111111111";

describe("CanaryService", () => {
  it("registers canaries with masked IDs, blocks manual SYSTEM_VERIFIED spoofing, and records ADMIN_ATTESTED checkpoints", async () => {
    const executor = makeCanaryTestExecutor();
    const campaignRepo = new CampaignRepository(executor);
    const canaryRepo = new CanaryRepository(executor);
    const participantRepo = new ParticipantRepository(executor);
    const auditService = new AuditService({
      auditRepo: new AuditRepository(executor),
      campaignRepo,
      canaryRepo,
      participantRepo,
      cycleRepo: new CycleRepository(executor),
      runRepo: new RunRepository(executor),
    });

    const service = new CanaryService({
      campaignRepo,
      canaryRepo,
      participantRepo,
      auditService,
    });

    await expect(
      service.registerCanary(adminAuth, {
        campaignId: planId,
        provider: "sharepoint",
        externalObjectId: "doc-1234567890-abcdef",
        label: "Company Handbook",
        checkpointType: CheckpointType.SYSTEM_VERIFIED,
      }),
    ).rejects.toThrow(InputValidationError);

    const registered = await service.registerCanary(adminAuth, {
      campaignId: planId,
      provider: "sharepoint",
      externalObjectId: "doc-1234567890-abcdef",
      label: "Company Handbook",
      isPositiveControl: true,
    });

    expect(registered.externalObjectIdMasked).toBe("doc-12…cdef");
    expect(registered.checkpointType).toBe(CheckpointType.UNKNOWN);

    // Duplicate registration must fail with CONFLICT_DUPLICATE.
    await expect(
      service.registerCanary(adminAuth, {
        campaignId: planId,
        provider: "sharepoint",
        externalObjectId: "doc-1234567890-abcdef",
        label: "Company Handbook Dup",
      }),
    ).rejects.toThrowError(ContextFenceError);

    const attested = await service.updateCanary(adminAuth, {
      campaignId: planId,
      canaryId: registered.id,
      confirmedAt: "2026-12-11T12:00:00.000Z",
    });

    expect(attested.checkpointType).toBe(CheckpointType.ADMIN_ATTESTED);
    expect(attested.checkpointActorAccountId).toBe("acc-admin");
    expect(attested.lastConfirmedIndexAt).toBe("2026-12-11T12:00:00.000Z");

    const deactivated = await service.deactivateCanary(adminAuth, {
      campaignId: planId,
      canaryId: registered.id,
    });
    expect(deactivated.active).toBe(false);

    // Unauthorized caller cannot register a canary.
    await expect(
      service.registerCanary(
        { accountId: "acc-other", tenantId: "tenant-1", environmentId: "env-1" },
        {
          campaignId: planId,
          provider: "sharepoint",
          externalObjectId: "doc-999",
          label: "Unauthorized",
        },
      ),
    ).rejects.toThrowError(new ContextFenceError(ErrorCode.FORBIDDEN_ADMIN_ONLY));
  });
});
