import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ConfirmDialog } from "./ConfirmDialog";
import { DataTable } from "./DataTable";
import { EmptyState } from "./EmptyState";
import { ErrorState } from "./ErrorState";
import {
  StatusBadge,
  checkpointDisplayLabel,
  checkpointToVariant,
  outcomeToVariant,
} from "./StatusBadge";
import { campaignStatusVariant, cycleStatusVariant, runStatusVariant } from "../shared/format";
import { ToastStack } from "./ToastStack";

describe("Stage 5 reusable UI primitives", () => {
  it("renders accessible DataTable with caption, headers, and empty state", () => {
    const { rerender } = render(
      <DataTable
        caption="Canary documents"
        columns={[
          { key: "label", header: "Canary", render: (r: { id: string; label: string }) => r.label },
          { key: "id", header: "Identifier", render: (r) => r.id },
        ]}
        rows={[{ id: "can-1", label: "Company Handbook" }]}
        getRowKey={(r) => r.id}
        emptyState={<EmptyState title="No canaries" description="Register a canary document." />}
      />,
    );

    expect(screen.getByRole("region", { name: "Canary documents" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Canary" })).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "Company Handbook" })).toBeInTheDocument();

    rerender(
      <DataTable
        caption="Canary documents"
        columns={[{ key: "label", header: "Canary", render: () => null }]}
        rows={[]}
        getRowKey={() => "0"}
        emptyState={<EmptyState title="No canaries" description="Register a canary document." />}
      />,
    );
    expect(screen.getByText("No canaries")).toBeInTheDocument();
  });

  it("renders ErrorState retry action, StatusBadge, ConfirmDialog, and ToastStack", () => {
    const onRetry = vi.fn();
    const onConfirm = vi.fn();
    const onDismiss = vi.fn();

    render(
      <div>
        <StatusBadge label="PASS" variant={outcomeToVariant("PASS")} />
        <ErrorState message="Request timed out" code="QUERY_TIMEOUT" onRetry={onRetry} />
        <ConfirmDialog
          open
          title="Deactivate canary?"
          description="Canary will no longer run."
          destructive
          onConfirm={onConfirm}
          onCancel={vi.fn()}
        />
        <ToastStack
          toasts={[{ id: "t1", tone: "success", title: "Matrix saved" }]}
          onDismiss={onDismiss}
        />
      </div>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Retry when connector load subsides/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /Dismiss notification: Matrix saved/i }));
    expect(onDismiss).toHaveBeenCalledWith("t1");
  });

  it("maps outcome, checkpoint, campaign, cycle, and run statuses to consistent variants", () => {
    expect(outcomeToVariant("PASS")).toBe("success");
    expect(outcomeToVariant("FAIL")).toBe("error");
    expect(outcomeToVariant("INCONCLUSIVE")).toBe("warning");
    expect(checkpointToVariant("SYSTEM_VERIFIED")).toBe("success");
    expect(checkpointToVariant("ADMIN_ATTESTED")).toBe("info");
    expect(checkpointToVariant("UNKNOWN")).toBe("warning");
    expect(checkpointDisplayLabel("SYSTEM_VERIFIED")).toBe("System verified");
    expect(checkpointDisplayLabel("ADMIN_ATTESTED")).toBe("Admin attested");
    expect(checkpointDisplayLabel("UNKNOWN")).toBe("Unverified");
    expect(campaignStatusVariant("ACTIVE")).toBe("success");
    expect(campaignStatusVariant("DRAFT")).toBe("info");
    expect(campaignStatusVariant("ARCHIVED")).toBe("neutral");
    expect(cycleStatusVariant("COMPLETED")).toBe("success");
    expect(cycleStatusVariant("PARTIAL")).toBe("warning");
    expect(cycleStatusVariant("FAILED")).toBe("error");
    expect(runStatusVariant("COMPLETED")).toBe("success");
  });
});
