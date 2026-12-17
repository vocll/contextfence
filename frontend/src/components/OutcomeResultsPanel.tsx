import { AlertTriangle, CheckCircle2, ShieldCheck } from "lucide-react";
import { describeReasonCode, formatVisibilityLabel } from "../shared/format";
import type { CanaryResultView, Outcome } from "../types/api";
import { DataTable, type DataTableColumn } from "./DataTable";
import { EmptyState } from "./EmptyState";
import { StatusBadge, outcomeToVariant } from "./StatusBadge";

export function OutcomeResultsPanel({
  caption,
  outcome,
  positiveControlSatisfied,
  results,
}: {
  caption: string;
  outcome?: Outcome;
  positiveControlSatisfied: boolean;
  results: readonly CanaryResultView[];
}) {
  const passCount = results.filter((r) => r.outcome === "PASS").length;
  const failCount = results.filter((r) => r.outcome === "FAIL").length;
  const inconclusiveCount = results.filter((r) => r.outcome === "INCONCLUSIVE").length;

  const columns: DataTableColumn<CanaryResultView>[] = [
    {
      key: "label",
      header: "Canary document",
      render: (row) => <span style={{ fontWeight: 600 }}>{row.label}</span>,
    },
    {
      key: "expected",
      header: "Expected",
      render: (row) => (
        <StatusBadge
          label={formatVisibilityLabel(row.expectedVisible)}
          variant={row.expectedVisible ? "info" : "neutral"}
        />
      ),
    },
    {
      key: "observed",
      header: "Observed",
      render: (row) => (
        <StatusBadge
          label={formatVisibilityLabel(row.observedVisible)}
          variant={
            row.observedVisible === null
              ? "warning"
              : row.observedVisible === row.expectedVisible
                ? "success"
                : "error"
          }
        />
      ),
    },
    {
      key: "outcome",
      header: "Classification",
      render: (row) => (
        <StatusBadge label={row.outcome} variant={outcomeToVariant(row.outcome)} kind="outcome" />
      ),
    },
    {
      key: "reason",
      header: "Reason & policy explanation",
      render: (row) => (
        <div className="cf-stack-sm" style={{ gap: "4px" }}>
          <span className="cf-mono" style={{ fontWeight: 600 }}>
            {row.reasonCode}
          </span>
          <span className="cf-hint">{describeReasonCode(row.reasonCode)}</span>
        </div>
      ),
    },
  ];

  return (
    <div className="cf-stack-sm">
      <div
        className={`cf-banner ${positiveControlSatisfied ? "cf-banner-info" : "cf-banner-warning"}`}
        role="status"
      >
        {positiveControlSatisfied ? (
          <ShieldCheck size={18} aria-hidden="true" />
        ) : (
          <AlertTriangle size={18} aria-hidden="true" />
        )}
        <span>
          {positiveControlSatisfied
            ? "Positive-control baseline succeeded for this session: absent expected-hidden canaries are backed by working retrieval."
            : "Positive-control baseline was NOT satisfied: expected-hidden absences cannot prove restriction and are downgraded to INCONCLUSIVE."}
        </span>
      </div>

      <div className="cf-row-between cf-card-muted">
        <div className="cf-row">
          {outcome ? (
            <StatusBadge
              label={`Overall: ${outcome}`}
              variant={outcomeToVariant(outcome)}
              kind="outcome"
            />
          ) : null}
          <StatusBadge label={`${passCount} PASS`} variant="success" />
          <StatusBadge label={`${failCount} FAIL`} variant={failCount > 0 ? "error" : "neutral"} />
          <StatusBadge
            label={`${inconclusiveCount} INCONCLUSIVE`}
            variant={inconclusiveCount > 0 ? "warning" : "neutral"}
          />
        </div>
        <span className="cf-hint">
          <CheckCircle2
            size={14}
            aria-hidden="true"
            style={{ verticalAlign: "text-bottom", marginRight: "4px" }}
          />
          Server-evaluated deterministic classification
        </span>
      </div>

      <DataTable
        caption={caption}
        columns={columns}
        rows={results}
        getRowKey={(row) => row.canaryId}
        emptyState={
          <EmptyState
            title="No canary evaluations in this run"
            description="No active canary evaluations were recorded for this test run."
          />
        }
      />
    </div>
  );
}
