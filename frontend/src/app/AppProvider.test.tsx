import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@forge/bridge", () => ({
  invoke: vi.fn(),
}));

import { AppProvider, useAppContext } from "./AppProvider";
import { api, ContextFenceApiError } from "./api";

function Probe() {
  const { bootStatus, bootError, currentUser, campaigns, refreshBootstrap, pushToast } =
    useAppContext();

  if (bootStatus === "loading") {
    return <div>loading-state</div>;
  }
  if (bootStatus === "error") {
    return (
      <div>
        <span>{bootError?.message}</span>
        <button type="button" onClick={() => void refreshBootstrap()}>
          retry-btn
        </button>
      </div>
    );
  }
  return (
    <div>
      <span>{currentUser?.accountId}</span>
      <span>campaigns:{campaigns.length}</span>
      <button type="button" onClick={() => pushToast({ tone: "success", title: "Saved settings" })}>
        toast-btn
      </button>
      <button type="button" onClick={() => pushToast({ tone: "error", title: "Action blocked" })}>
        error-toast-btn
      </button>
    </div>
  );
}

describe("AppProvider", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("recovers from bootstrap error via retry and exposes trusted user context", async () => {
    vi.spyOn(api, "healthCheck")
      .mockRejectedValueOnce(
        new ContextFenceApiError({
          code: "FORGE_SCOPE_MISSING",
          message: "Required scopes pending approval",
          retryable: true,
        }),
      )
      .mockResolvedValueOnce({
        status: "ok",
        timestamp: "2026-12-11T10:00:00.000Z",
        migrationVersionCount: 8,
      });

    vi.spyOn(api, "getCurrentUser").mockResolvedValue({
      accountId: "acc-finance",
      tenantId: "tenant-1",
      isAdmin: false,
      assignedCampaignIds: ["plan-1"],
    });
    vi.spyOn(api, "listCampaigns").mockResolvedValue([]);

    render(
      <AppProvider>
        <Probe />
      </AppProvider>,
    );

    expect(screen.getByText("loading-state")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText("Required scopes pending approval")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "retry-btn" }));
    await waitFor(() => {
      expect(screen.getByText("acc-finance")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "toast-btn" }));
    expect(screen.getAllByText("Saved settings").length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole("button", { name: /Dismiss notification: Saved settings/i }));
    expect(screen.queryByText("Saved settings")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "error-toast-btn" }));
    expect(screen.getAllByText("Action blocked").length).toBeGreaterThanOrEqual(1);
  });
});
