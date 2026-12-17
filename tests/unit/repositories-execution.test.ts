import { describe, expect, it } from "vitest";
import { CycleStatus, Outcome, RunStatus } from "../../src/domain/enums";
import { CycleRepository } from "../../src/repositories/cycle.repository";
import { ExpectationRepository } from "../../src/repositories/expectation.repository";
import { ResultRepository } from "../../src/repositories/result.repository";
import { RunRepository } from "../../src/repositories/run.repository";
import type { SqlExecutor, SqlParam } from "../../src/repositories/sql";

interface RecordedCall {
  statement: string;
  params: SqlParam[];
}

function makeRecorder(responder?: (call: RecordedCall) => unknown[]): {
  executor: SqlExecutor;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const executor: SqlExecutor = {
    async query<Row>(statement: string, params: SqlParam[] = []): Promise<Row[]> {
      const call = { statement, params };
      calls.push(call);
      return (responder ? responder(call) : []) as Row[];
    },
    async execute(statement: string, params: SqlParam[] = []) {
      calls.push({ statement, params });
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
  return { executor, calls };
}

describe("Expectation, Cycle, Run, and Result repositories", () => {
  it("ExpectationRepository updates existing cells, inserts new cells, and removes stale ones under tenant scope", async () => {
    const existingRows = [
      {
        id: "exp-1",
        tenant_id: "tenant-a",
        plan_id: "plan-1",
        participant_id: "part-1",
        canary_id: "can-1",
        expected_visible: 1,
        created_at: "2026-12-11 10:00:00.000",
        updated_at: "2026-12-11 10:00:00.000",
      },
      {
        id: "exp-stale",
        tenant_id: "tenant-a",
        plan_id: "plan-1",
        participant_id: "part-old",
        canary_id: "can-1",
        expected_visible: 0,
        created_at: "2026-12-11 10:00:00.000",
        updated_at: "2026-12-11 10:00:00.000",
      },
    ];

    const { executor, calls } = makeRecorder((call) => {
      if (call.statement.includes("FROM visibility_expectation")) {
        return existingRows;
      }
      return [];
    });

    const repo = new ExpectationRepository(executor);
    const updated = await repo.replaceMatrix("tenant-a", "plan-1", [
      { participantId: "part-1", canaryId: "can-1", expectedVisible: false },
      { participantId: "part-2", canaryId: "can-1", expectedVisible: true },
    ]);

    expect(updated).toHaveLength(2);
    expect(updated[0]).toMatchObject({ id: "exp-1", expectedVisible: false });
    expect(updated[1]).toMatchObject({ participantId: "part-2", expectedVisible: true });
    expect(calls.some((c) => c.statement.includes("UPDATE visibility_expectation"))).toBe(true);
    expect(calls.some((c) => c.statement.includes("INSERT INTO visibility_expectation"))).toBe(
      true,
    );
    expect(calls.some((c) => c.statement.includes("DELETE FROM visibility_expectation"))).toBe(
      true,
    );
  });

  it("CycleRepository and RunRepository enforce tenant and plan scoping", async () => {
    const { executor } = makeRecorder((call) => {
      if (call.statement.includes("FROM test_cycle") && call.params[0] === "tenant-a") {
        return [
          {
            id: "cyc-1",
            tenant_id: "tenant-a",
            plan_id: "plan-1",
            started_by: "acc-admin",
            started_at: "2026-12-11 10:00:00.000",
            completed_at: null,
            status: "RUNNING",
          },
        ];
      }
      if (call.statement.includes("FROM test_run") && call.params[0] === "tenant-a") {
        return [
          {
            id: "run-1",
            tenant_id: "tenant-a",
            cycle_id: "cyc-1",
            participant_id: "part-1",
            authenticated_account_id: "acc-fin",
            query_key_version: "twg-v1",
            request_time: "2026-12-11 10:02:00.000",
            status: "COMPLETED",
            error_code: null,
            positive_control_satisfied: 1,
          },
        ];
      }
      return [];
    });

    const cycles = new CycleRepository(executor);
    expect(
      await cycles.updateStatus("tenant-a", "other-plan", "cyc-1", CycleStatus.COMPLETED),
    ).toBeNull();
    const completedCycle = await cycles.updateStatus(
      "tenant-a",
      "plan-1",
      "cyc-1",
      CycleStatus.COMPLETED,
      "2026-12-11T10:10:00.000Z",
    );
    expect(completedCycle?.status).toBe(CycleStatus.COMPLETED);

    const runs = new RunRepository(executor);
    const createdRun = await runs.create("tenant-a", {
      cycleId: "cyc-1",
      participantId: "part-1",
      authenticatedAccountId: "acc-fin",
      queryKeyVersion: "twg-v1",
      status: RunStatus.RUNNING,
      positiveControlSatisfied: false,
    });
    expect(createdRun.status).toBe(RunStatus.RUNNING);
    expect(await runs.findById("tenant-b", "run-1")).toBeNull();
    expect((await runs.findById("tenant-a", "run-1"))?.positiveControlSatisfied).toBe(true);
  });

  it("ResultRepository preserves null observed_visible on inconclusive runs", async () => {
    const { executor } = makeRecorder((call) => {
      if (call.statement.includes("FROM test_result") && call.params[0] === "tenant-a") {
        return [
          {
            id: "res-1",
            tenant_id: "tenant-a",
            run_id: "run-1",
            canary_id: "can-1",
            expected_visible: 1,
            observed_visible: null,
            outcome: "INCONCLUSIVE",
            reason_code: "QUERY_FAILED",
            created_at: "2026-12-11 10:03:00.000",
          },
        ];
      }
      return [];
    });

    const repo = new ResultRepository(executor);
    const created = await repo.createMany("tenant-a", "run-1", [
      {
        canaryId: "can-1",
        expectedVisible: true,
        observedVisible: null,
        outcome: Outcome.INCONCLUSIVE,
        reasonCode: "QUERY_FAILED",
      },
    ]);
    expect(created[0]?.observedVisible).toBeNull();

    const loaded = await repo.listByRun("tenant-a", "run-1");
    expect(loaded[0]?.observedVisible).toBeNull();
    expect(loaded[0]?.outcome).toBe(Outcome.INCONCLUSIVE);
  });
});
