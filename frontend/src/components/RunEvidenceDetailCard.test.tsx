import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@forge/bridge", () => ({
  invoke: vi.fn(),
}));

import { api } from "../app/api";
import { RunEvidenceDetailCard } from "./RunEvidenceDetailCard";

describe("RunEvidenceDetailCard", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("loads and renders persisted evidence metadata via getRunEvidence", async () => {
    const getEvidenceSpy = vi.spyOn(api, "getRunEvidence").mockResolvedValue({
      runId: "run-42",
      cycleId: "cycle-9",
      participantId: "part-eng",
      participantLabel: "Software Engineer",
      authenticatedAccountId: "acc-eng-42",
      queryKeyVersion: "twg-query-v1",
      requestTime: "2026-12-11T10:15:00.000Z",
      status: "COMPLETED",
      positiveControlSatisfied: true,
      results: [
        {
          canaryId: "canary-fin",
          label: "FY2027 Finance Budget",
          expectedVisible: false,
          observedVisible: true,
          outcome: "FAIL",
          reasonCode: "UNEXPECTED_DOCUMENT_ACCESS",
        },
      ],
    });

    render(<RunEvidenceDetailCard runId="run-42" />);

    await waitFor(() => {
      expect(getEvidenceSpy).toHaveBeenCalledWith({ runId: "run-42" });
    });
    expect(screen.getByText("Software Engineer")).toBeInTheDocument();
    expect(screen.getByText("acc-eng-42")).toBeInTheDocument();
    expect(screen.getByText("twg-query-v1")).toBeInTheDocument();
    expect(screen.getByText("UNEXPECTED_DOCUMENT_ACCESS")).toBeInTheDocument();
  });
});
