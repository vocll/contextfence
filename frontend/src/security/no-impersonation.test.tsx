import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { invokeMock } = vi.hoisted(() => ({
  invokeMock: vi.fn(),
}));

vi.mock("@forge/bridge", () => ({
  invoke: invokeMock,
}));

import { api } from "../app/api";
import { AppProvider } from "../app/AppProvider";
import { RunAccessTestPage } from "../pages/RunAccessTestPage";

describe("Frontend zero-impersonation security invariants (Task 062)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    invokeMock.mockReset();
  });

  it("strips any extra fields and transmits strictly { cycleId } to runMyAccessTest", async () => {
    invokeMock.mockResolvedValue({
      ok: true,
      data: {
        runId: "run-1",
        cycleId: "cycle-1",
        authenticatedUserLabel: "Signed-In User (acc-real)",
        queryKeyVersion: "twg-query-v1",
        requestTime: "2026-12-11T10:00:00.000Z",
        outcome: "PASS",
        positiveControlSatisfied: true,
        results: [],
      },
    });

    const forgedPayload = {
      cycleId: "cycle-1",
      accountId: "acc-spoofed",
      participantId: "part-spoofed",
      impersonateUser: "finance-admin",
    } as unknown as { cycleId: string };

    await api.runMyAccessTest(forgedPayload);

    expect(invokeMock).toHaveBeenCalledTimes(1);
    expect(invokeMock).toHaveBeenCalledWith("runMyAccessTest", { cycleId: "cycle-1" });
  });

  it("exposes no user/participant/impersonation selector on RunAccessTestPage", async () => {
    vi.spyOn(api, "healthCheck").mockResolvedValue({
      status: "ok",
      timestamp: "2026-12-11T10:00:00.000Z",
      migrationVersionCount: 8,
    });
    vi.spyOn(api, "getCurrentUser").mockResolvedValue({
      accountId: "acc-real",
      tenantId: "tenant-1",
      isAdmin: true,
      assignedCampaignIds: ["11111111-1111-4111-8111-111111111111"],
    });
    vi.spyOn(api, "listCampaigns").mockResolvedValue([]);
    vi.spyOn(api, "getCampaignDetails").mockResolvedValue({
      campaign: {
        id: "11111111-1111-4111-8111-111111111111",
        name: "Test Campaign",
        status: "ACTIVE",
        participantCount: 2,
        canaryCount: 3,
        updatedAt: "2026-12-11T10:00:00.000Z",
      },
      role: "ADMIN",
      expectationCount: 6,
      activeCycle: {
        id: "22222222-2222-4222-8222-222222222222",
        planId: "11111111-1111-4111-8111-111111111111",
        startedBy: "acc-real",
        startedAt: "2026-12-11T10:00:00.000Z",
        status: "RUNNING",
        runCount: 0,
      },
      participants: [
        {
          id: "part-1",
          displayLabel: "Finance Analyst",
          roleLabel: "Finance",
          active: true,
          hasRunInActiveCycle: false,
        },
        {
          id: "part-2",
          displayLabel: "Software Engineer",
          roleLabel: "Engineering",
          active: true,
          hasRunInActiveCycle: false,
        },
      ],
      canaries: [],
    });
    vi.spyOn(api, "listCycles").mockResolvedValue([]);

    render(
      <AppProvider>
        <RunAccessTestPage campaignId="11111111-1111-4111-8111-111111111111" />
      </AppProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Run my access test/i })).toBeInTheDocument();
    });

    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByText(/Run as /i)).toBeNull();
  });
});
