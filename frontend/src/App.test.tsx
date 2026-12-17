import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@forge/bridge", () => ({
  invoke: vi.fn(),
}));

import App from "./App";
import { api } from "./app/api";

describe("App shell and navigation", () => {
  beforeEach(() => {
    window.location.hash = "#/";
    vi.restoreAllMocks();
    vi.spyOn(api, "healthCheck").mockResolvedValue({
      status: "ok",
      timestamp: "2026-12-11T10:00:00.000Z",
      migrationVersionCount: 8,
    });
    vi.spyOn(api, "getCurrentUser").mockResolvedValue({
      accountId: "acc-admin",
      tenantId: "tenant-1",
      isAdmin: true,
      assignedCampaignIds: [],
    });
    vi.spyOn(api, "listCampaigns").mockResolvedValue([
      {
        id: "plan-1",
        name: "Finance Knowledge Visibility",
        status: "ACTIVE",
        participantCount: 2,
        canaryCount: 3,
        updatedAt: "2026-12-11T10:00:00.000Z",
      },
    ]);
  });

  it("renders sidebar, signed-in identity, and navigates across campaign views", async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Overview" })).toBeInTheDocument();
    });

    expect(screen.getByText("acc-admin")).toBeInTheDocument();
    expect(screen.getByText("Forge SQL ready")).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole("button", { name: /Run My Access Test/i })[0]!);
    expect(screen.getByRole("heading", { name: "Run My Access Test" })).toBeInTheDocument();
  });
});
