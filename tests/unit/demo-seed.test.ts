import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ContextFenceError } from "../../src/domain/errors";
import type { AuthContext } from "../../src/domain/types";
import { InputValidationError } from "../../src/domain/validation";
import { AuditRepository } from "../../src/repositories/audit.repository";
import { CampaignRepository } from "../../src/repositories/campaign.repository";
import { CanaryRepository } from "../../src/repositories/canary.repository";
import { ExpectationRepository } from "../../src/repositories/expectation.repository";
import { ParticipantRepository } from "../../src/repositories/participant.repository";
import type { SqlExecutor, SqlParam } from "../../src/repositories/sql";
import { AuditService } from "../../src/services/audit.service";
import { DemoSeedService } from "../../src/services/demo-seed.service";

function makeSeedSqlExecutor() {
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

  const executor: SqlExecutor = {
    async query<Row>(statement: string, params: SqlParam[] = []): Promise<Row[]> {
      const tenantId = params[0];
      if (statement.includes("FROM test_plan")) {
        if (statement.includes("AND name = ?")) {
          return db.test_plan.filter(
            (r) => r.tenant_id === tenantId && r.name === params[1],
          ) as Row[];
        }
        return db.test_plan.filter((r) => r.tenant_id === tenantId && r.id === params[1]) as Row[];
      }
      if (statement.includes("FROM test_participant")) {
        if (statement.includes("AND account_id = ?")) {
          return db.test_participant.filter(
            (r) =>
              r.tenant_id === tenantId && r.plan_id === params[1] && r.account_id === params[2],
          ) as Row[];
        }
        return db.test_participant.filter(
          (r) => r.tenant_id === tenantId && r.plan_id === params[1],
        ) as Row[];
      }
      if (statement.includes("FROM canary_document")) {
        if (statement.includes("AND external_object_id_hash = ?")) {
          return db.canary_document.filter(
            (r) =>
              r.tenant_id === tenantId &&
              r.plan_id === params[1] &&
              r.provider === params[2] &&
              r.external_object_id_hash === params[3],
          ) as Row[];
        }
        return db.canary_document.filter(
          (r) => r.tenant_id === tenantId && r.plan_id === params[1],
        ) as Row[];
      }
      if (statement.includes("FROM visibility_expectation")) {
        return db.visibility_expectation.filter(
          (r) => r.tenant_id === tenantId && r.plan_id === params[1],
        ) as Row[];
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
        const row = db.test_plan.find(
          (r) => r.tenant_id === params[params.length - 2] && r.id === params[params.length - 1],
        );
        if (row && statement.includes("status = ?")) {
          row.status = params[0];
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
      } else if (statement.startsWith("DELETE FROM visibility_expectation")) {
        db.visibility_expectation = db.visibility_expectation.filter(
          (r) => !(r.tenant_id === params[0] && r.plan_id === params[1]),
        );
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
      } else if (
        statement.startsWith("INSERT INTO test_cycle") ||
        statement.startsWith("INSERT INTO test_run") ||
        statement.startsWith("INSERT INTO test_result")
      ) {
        throw new Error(`Forbidden execution insert during demo seed: ${statement}`);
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

  return { executor, db };
}

const validSeedPayload = {
  campaign: { name: "Finance Knowledge Visibility" },
  participants: [
    { accountId: "acc-finance-real", displayLabel: "Finance", roleLabel: "Finance tester" },
    { accountId: "acc-eng-real", displayLabel: "Engineering", roleLabel: "Engineering tester" },
  ],
  canaries: [
    {
      id: "ORG-SHARED-01",
      label: "Company Handbook",
      provider: "google_drive",
      externalObjectId: "real-doc-shared-01",
      sourceUrl: "https://drive.google.com/file/d/shared01/view",
    },
    {
      id: "FIN-RESTRICTED-01",
      label: "FY2027 Finance Budget Planning",
      provider: "google_drive",
      externalObjectId: "real-doc-fin-01",
    },
    {
      id: "ENG-RESTRICTED-01",
      label: "Engineering Architecture Notes",
      provider: "google_drive",
      externalObjectId: "real-doc-eng-01",
    },
  ],
  expectations: [
    ["ORG-SHARED-01", "acc-finance-real", true],
    ["FIN-RESTRICTED-01", "acc-finance-real", true],
    ["ENG-RESTRICTED-01", "acc-finance-real", false],
    ["ORG-SHARED-01", "acc-eng-real", true],
    ["FIN-RESTRICTED-01", "acc-eng-real", false],
    ["ENG-RESTRICTED-01", "acc-eng-real", true],
  ],
};

const devAdminAuth: AuthContext = {
  accountId: "acc-seed-admin",
  tenantId: "tenant-dev",
  environmentId: "env-dev-1",
  environmentType: "DEVELOPMENT",
};

const validEnv = {
  DEMO_SEED_ENABLED: "true",
  DEMO_SEED_TENANT_ID: "tenant-dev",
  DEMO_SEED_ENVIRONMENT_ID: "env-dev-1",
  DEMO_SEED_ADMIN_ACCOUNT_ID: "acc-seed-admin",
};

describe("DemoSeedService (Tasks 095 & 097)", () => {
  it("enforces all environment guards and rejects production or mismatched identity", async () => {
    const { executor } = makeSeedSqlExecutor();
    const service = new DemoSeedService({
      campaignRepo: new CampaignRepository(executor),
      canaryRepo: new CanaryRepository(executor),
      participantRepo: new ParticipantRepository(executor),
      expectationRepo: new ExpectationRepository(executor),
      auditService: new AuditService({
        auditRepo: new AuditRepository(executor),
        campaignRepo: new CampaignRepository(executor),
        canaryRepo: new CanaryRepository(executor),
        participantRepo: new ParticipantRepository(executor),
      }),
    });

    await expect(
      service.applySeed(devAdminAuth, validSeedPayload, {
        ...validEnv,
        DEMO_SEED_ENABLED: "false",
      }),
    ).rejects.toThrowError(/DEMO_SEED_ENABLED equals 'true'/i);

    await expect(
      service.applySeed(
        { ...devAdminAuth, environmentType: "PRODUCTION" },
        validSeedPayload,
        validEnv,
      ),
    ).rejects.toThrowError(ContextFenceError);

    await expect(
      service.applySeed({ ...devAdminAuth, tenantId: "other-tenant" }, validSeedPayload, validEnv),
    ).rejects.toThrowError(ContextFenceError);

    await expect(
      service.applySeed(
        { ...devAdminAuth, environmentId: "env-other" },
        validSeedPayload,
        validEnv,
      ),
    ).rejects.toThrowError(ContextFenceError);

    await expect(
      service.applySeed({ ...devAdminAuth, accountId: "acc-other" }, validSeedPayload, validEnv),
    ).rejects.toThrowError(ContextFenceError);
  });

  it("applies configuration idempotently without fabricating cycles, runs, or results", async () => {
    const { executor, db } = makeSeedSqlExecutor();
    const service = new DemoSeedService({
      campaignRepo: new CampaignRepository(executor),
      canaryRepo: new CanaryRepository(executor),
      participantRepo: new ParticipantRepository(executor),
      expectationRepo: new ExpectationRepository(executor),
      auditService: new AuditService({
        auditRepo: new AuditRepository(executor),
        campaignRepo: new CampaignRepository(executor),
        canaryRepo: new CanaryRepository(executor),
        participantRepo: new ParticipantRepository(executor),
      }),
    });

    const first = await service.applySeed(devAdminAuth, validSeedPayload, validEnv);
    expect(first).toMatchObject({
      createdCampaign: true,
      participantsCreated: 2,
      participantsReused: 0,
      canariesCreated: 3,
      canariesReused: 0,
      expectationCount: 6,
    });

    // Rerun must be strictly idempotent without duplicating configuration records.
    const second = await service.applySeed(devAdminAuth, validSeedPayload, validEnv);
    expect(second).toMatchObject({
      campaignId: first.campaignId,
      createdCampaign: false,
      participantsCreated: 0,
      participantsReused: 2,
      canariesCreated: 0,
      canariesReused: 3,
      expectationCount: 6,
    });

    expect(db.test_plan).toHaveLength(1);
    expect(db.test_participant).toHaveLength(2);
    expect(db.canary_document).toHaveLength(3);
    expect(db.visibility_expectation).toHaveLength(6);
    expect(db.test_cycle).toHaveLength(0);
    expect(db.test_run).toHaveLength(0);
    expect(db.test_result).toHaveLength(0);
    expect(db.audit_event.filter((e) => e.event_type === "DEMO_SEED_APPLIED")).toHaveLength(2);
  });

  it("rejects angle-bracket placeholders and forbidden execution history keys", async () => {
    const { executor } = makeSeedSqlExecutor();
    const service = new DemoSeedService({
      campaignRepo: new CampaignRepository(executor),
      canaryRepo: new CanaryRepository(executor),
      participantRepo: new ParticipantRepository(executor),
      expectationRepo: new ExpectationRepository(executor),
      auditService: new AuditService({
        auditRepo: new AuditRepository(executor),
        campaignRepo: new CampaignRepository(executor),
        canaryRepo: new CanaryRepository(executor),
        participantRepo: new ParticipantRepository(executor),
      }),
    });

    await expect(
      service.applySeed(
        devAdminAuth,
        {
          ...validSeedPayload,
          canaries: [
            {
              ...validSeedPayload.canaries[0]!,
              externalObjectId: "<REAL_EXTERNAL_ID>",
            },
            validSeedPayload.canaries[1]!,
            validSeedPayload.canaries[2]!,
          ],
        },
        validEnv,
      ),
    ).rejects.toThrowError(InputValidationError);

    await expect(
      service.applySeed(
        devAdminAuth,
        {
          ...validSeedPayload,
          runs: [{ outcome: "PASS" }],
        },
        validEnv,
      ),
    ).rejects.toThrowError(InputValidationError);
  });

  it("verifies CLI validator accepts valid config-only seed and architecturally blocks fabricated history (Tasks 096 & 097)", () => {
    const seedServiceSource = readFileSync(
      resolve(process.cwd(), "src", "services", "demo-seed.service.ts"),
      "utf8",
    );
    expect(seedServiceSource).not.toMatch(/\b(CycleRepository|RunRepository|ResultRepository)\b/);
    expect(seedServiceSource).not.toContain("INSERT INTO test_cycle");
    expect(seedServiceSource).not.toContain("INSERT INTO test_run");
    expect(seedServiceSource).not.toContain("INSERT INTO test_result");

    const dir = mkdtempSync(join(tmpdir(), "cf-seed-"));
    try {
      const validPath = join(dir, "valid.json");
      writeFileSync(validPath, JSON.stringify(validSeedPayload), "utf8");
      const out = execFileSync(
        process.execPath,
        [resolve(process.cwd(), "scripts", "validate-demo-seed.mjs"), "--file", validPath],
        { encoding: "utf8" },
      );
      expect(out).toContain("Demo seed configuration valid");

      const incompletePath = join(dir, "incomplete.json");
      writeFileSync(
        incompletePath,
        JSON.stringify({
          ...validSeedPayload,
          expectations: validSeedPayload.expectations.slice(0, 4),
        }),
        "utf8",
      );
      expect(() =>
        execFileSync(
          process.execPath,
          [resolve(process.cwd(), "scripts", "validate-demo-seed.mjs"), "--file", incompletePath],
          { encoding: "utf8", stdio: "pipe" },
        ),
      ).toThrow();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
