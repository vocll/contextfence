import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@forge/bridge", () => ({
  invoke: vi.fn(),
}));

import { invoke } from "@forge/bridge";
import { api, ContextFenceApiError } from "./api";

const mockedInvoke = vi.mocked(invoke);

describe("Forge resolver API client", () => {
  beforeEach(() => {
    mockedInvoke.mockReset();
  });

  it("unwraps typed ok envelopes and forwards strictly cycleId for runMyAccessTest", async () => {
    mockedInvoke.mockResolvedValueOnce({
      ok: true,
      data: {
        runId: "run-1",
        cycleId: "cycle-1",
        authenticatedUserLabel: "Finance (acc-fin)",
        queryKeyVersion: "twg-v1",
        requestTime: "2026-12-11T10:00:00.000Z",
        outcome: "PASS",
        positiveControlSatisfied: true,
        results: [],
      },
    });

    const result = await api.runMyAccessTest({ cycleId: "cycle-1" });
    expect(result.runId).toBe("run-1");
    expect(mockedInvoke).toHaveBeenCalledWith("runMyAccessTest", { cycleId: "cycle-1" });
  });

  it("throws normalized ContextFenceApiError on safe backend error envelopes and bridge exceptions", async () => {
    mockedInvoke.mockResolvedValueOnce({
      ok: false,
      error: {
        code: "NOT_ASSIGNED_TO_CAMPAIGN",
        message: "Not assigned",
        retryable: false,
      },
    });

    await expect(api.runMyAccessTest({ cycleId: "cycle-1" })).rejects.toMatchObject({
      code: "NOT_ASSIGNED_TO_CAMPAIGN",
      message: "Not assigned",
      retryable: false,
    });

    mockedInvoke.mockRejectedValueOnce(new Error("Raw bridge failure with internal detail"));
    await expect(api.healthCheck()).rejects.toBeInstanceOf(ContextFenceApiError);
  });
});
