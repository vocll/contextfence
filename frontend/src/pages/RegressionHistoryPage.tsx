import { useCallback, useEffect, useId, useState } from "react";
import { AlertTriangle, Download, GitCompare, History, RefreshCw } from "lucide-react";
import { api, normalizeApiError } from "../app/api";
import { DataTable, type DataTableColumn } from "../components/DataTable";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { PageHeader } from "../components/PageHeader";
import { RunEvidenceDetailCard } from "../components/RunEvidenceDetailCard";
import { PageSkeleton } from "../components/Skeleton";
import { StatusBadge, outcomeToVariant } from "../components/StatusBadge";
import {
  cycleStatusVariant,
  describeReasonCode,
  formatTimestamp,
  formatVisibilityLabel,
  runStatusVariant,
} from "../shared/format";
import { buildRunMetadataCsv, triggerCsvDownload } from "../shared/csvExport";
import type {
  ApiError,
  AuditEventView,
  CampaignDetails,
  CanaryComparisonDiff,
  CycleResultsView,
  CycleSummaryView,
  RunComparisonView,
  RunEvidenceView,
} from "../types/api";

export function RegressionHistoryPage({
  campaignId,
  onNavigate,
}: {
  campaignId: string;
  onNavigate?: (path: string) => void;
}) {
  const [details, setDetails] = useState<CampaignDetails | null>(null);
  const [cycles, setCycles] = useState<CycleSummaryView[]>([]);
  const [cycleResultsMap, setCycleResultsMap] = useState<Record<string, CycleResultsView>>({});
  const [auditEvents, setAuditEvents] = useState<AuditEventView[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<ApiError | null>(null);

  const [selectedCycleId, setSelectedCycleId] = useState<string>("");
  const [inspectedRun, setInspectedRun] = useState<RunEvidenceView | null>(null);

  const [earlierRunId, setEarlierRunId] = useState<string>("");
  const [laterRunId, setLaterRunId] = useState<string>("");
  const [comparing, setComparing] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [comparison, setComparison] = useState<RunComparisonView | null>(null);
  const [showChangedOnly, setShowChangedOnly] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const earlierSelectId = useId();
  const laterSelectId = useId();

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setInspectedRun(null);
    setComparison(null);
    setCompareError(null);

    try {
      const [campaignDetails, cycleList] = await Promise.all([
        api.getCampaignDetails({ campaignId }),
        api.listCycles({ campaignId }),
      ]);
      setDetails(campaignDetails);
      setCycles(cycleList);

      const recentCycles = cycleList.slice(0, 10);
      const resultPairs = await Promise.all(
        recentCycles.map(async (cycle) => {
          const res = await api.getCycleResults({ cycleId: cycle.id });
          return [cycle.id, res] as const;
        }),
      );
      const nextMap: Record<string, CycleResultsView> = {};
      const allRuns: RunEvidenceView[] = [];
      for (const [cycleId, res] of resultPairs) {
        nextMap[cycleId] = res;
        allRuns.push(...res.runs);
      }
      setCycleResultsMap(nextMap);

      if (cycleList[0]) {
        setSelectedCycleId(cycleList[0].id);
      } else {
        setSelectedCycleId("");
      }

      if (allRuns.length >= 2) {
        // Pick two distinct runs automatically (most recent vs prior) for quick comparison.
        const sortedAsc = [...allRuns].sort(
          (a, b) => Date.parse(a.requestTime) - Date.parse(b.requestTime),
        );
        const latest = sortedAsc[sortedAsc.length - 1]!;
        const sameParticipantEarlier = [...sortedAsc]
          .slice(0, -1)
          .reverse()
          .find((r) => r.participantId === latest.participantId);
        const earlier = sameParticipantEarlier ?? sortedAsc[sortedAsc.length - 2]!;
        setEarlierRunId(earlier.runId);
        setLaterRunId(latest.runId);
      } else {
        setEarlierRunId("");
        setLaterRunId("");
      }

      if (campaignDetails.role === "ADMIN") {
        try {
          const events = await api.getAuditHistory({ campaignId });
          setAuditEvents(events);
        } catch {
          setAuditEvents([]);
        }
      } else {
        setAuditEvents([]);
      }
    } catch (error) {
      setLoadError(normalizeApiError(error));
    } finally {
      setLoading(false);
    }
  }, [campaignId]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const allRuns: RunEvidenceView[] = cycles.flatMap(
    (cycle) => cycleResultsMap[cycle.id]?.runs ?? [],
  );

  const handleCompareRuns = async () => {
    if (!earlierRunId || !laterRunId) {
      setCompareError("Select both an earlier baseline run and a later comparison run.");
      return;
    }
    if (earlierRunId === laterRunId) {
      setCompareError("Select two distinct runs to compare before/after visibility.");
      return;
    }

    setComparing(true);
    setCompareError(null);
    try {
      const diffView = await api.compareRuns({ earlierRunId, laterRunId });
      setComparison(diffView);
    } catch (error) {
      setCompareError(normalizeApiError(error).message);
      setComparison(null);
    } finally {
      setComparing(false);
    }
  };

  if (loading) {
    return (
      <section className="cf-stack">
        <PageHeader
          title="Regression History"
          subtitle="Loading persisted test cycles, run evidence, and audit logs."
        />
        <PageSkeleton />
      </section>
    );
  }

  if (loadError) {
    return (
      <section className="cf-stack">
        <PageHeader title="Regression History" />
        <ErrorState
          title="Unable to load Regression History"
          message={loadError.message}
          code={loadError.code}
          onRetry={loadError.retryable ? () => void loadHistory() : undefined}
        />
      </section>
    );
  }

  const selectedCycleResults = selectedCycleId ? cycleResultsMap[selectedCycleId] : undefined;

  const runColumns: DataTableColumn<RunEvidenceView>[] = [
    {
      key: "participant",
      header: "Participant",
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600 }}>{row.participantLabel}</div>
          <div className="cf-hint cf-mono">{row.authenticatedAccountId}</div>
        </div>
      ),
    },
    {
      key: "time",
      header: "Executed at",
      render: (row) => formatTimestamp(row.requestTime),
    },
    {
      key: "status",
      header: "Run status",
      render: (row) => (
        <div className="cf-row">
          <StatusBadge label={row.status} variant={runStatusVariant(row.status)} kind="status" />
          <StatusBadge
            label={row.positiveControlSatisfied ? "Pos-control OK" : "Pos-control missing"}
            variant={row.positiveControlSatisfied ? "info" : "warning"}
          />
        </div>
      ),
    },
    {
      key: "summary",
      header: "Canary outcomes",
      render: (row) => {
        const failCount = row.results.filter((r) => r.outcome === "FAIL").length;
        const incCount = row.results.filter((r) => r.outcome === "INCONCLUSIVE").length;
        const label =
          failCount > 0
            ? `${failCount} FAIL`
            : incCount > 0
              ? `${incCount} INCONCLUSIVE`
              : `${row.results.length} PASS`;
        const variant = failCount > 0 ? "error" : incCount > 0 ? "warning" : "success";
        return <StatusBadge label={label} variant={variant} kind="outcome" />;
      },
    },
    {
      key: "action",
      header: "Evidence",
      render: (row) => (
        <button
          type="button"
          className="cf-btn cf-btn-secondary cf-btn-sm"
          onClick={() => setInspectedRun(row)}
        >
          Inspect evidence
        </button>
      ),
    },
  ];

  const diffColumns: DataTableColumn<CanaryComparisonDiff>[] = [
    {
      key: "label",
      header: "Canary document",
      render: (row) => (
        <div className={row.changed ? "cf-diff-row-changed" : undefined} style={{ padding: "4px" }}>
          <div style={{ fontWeight: 600 }}>{row.label}</div>
          {row.changed ? <StatusBadge label="Changed" variant="error" kind="outcome" /> : null}
        </div>
      ),
    },
    {
      key: "earlier",
      header: "Earlier baseline",
      render: (row) => (
        <div className="cf-stack-sm" style={{ gap: "4px" }}>
          <div className="cf-row">
            <StatusBadge
              label={formatVisibilityLabel(row.earlierObservedVisible)}
              variant="neutral"
            />
            <StatusBadge
              label={row.earlierOutcome}
              variant={outcomeToVariant(row.earlierOutcome)}
              kind="outcome"
            />
          </div>
          <span className="cf-hint cf-mono">{row.earlierReasonCode}</span>
        </div>
      ),
    },
    {
      key: "later",
      header: "Later run",
      render: (row) => (
        <div className="cf-stack-sm" style={{ gap: "4px" }}>
          <div className="cf-row">
            <StatusBadge
              label={formatVisibilityLabel(row.laterObservedVisible)}
              variant={row.changed ? "error" : "neutral"}
            />
            <StatusBadge
              label={row.laterOutcome}
              variant={outcomeToVariant(row.laterOutcome)}
              kind="outcome"
            />
          </div>
          <span className="cf-hint cf-mono">{row.laterReasonCode}</span>
          <span className="cf-hint">{describeReasonCode(row.laterReasonCode)}</span>
        </div>
      ),
    },
  ];

  const auditColumns: DataTableColumn<AuditEventView>[] = [
    {
      key: "event",
      header: "Audit event",
      render: (row) => <span className="cf-mono">{row.eventType}</span>,
    },
    {
      key: "actor",
      header: "Actor",
      render: (row) => <span className="cf-mono">{row.actorAccountId}</span>,
    },
    {
      key: "entity",
      header: "Entity",
      render: (row) => <span className="cf-mono">{row.entityType}</span>,
    },
    {
      key: "time",
      header: "Recorded at",
      render: (row) => formatTimestamp(row.createdAt),
    },
  ];

  return (
    <section className="cf-stack">
      <PageHeader
        title="Regression History"
        subtitle={`Inspect genuine test cycles, stored evidence metadata, and before/after visibility diffs${details ? ` — ${details.campaign.name}` : ""}.`}
        actions={
          <div className="cf-row">
            {allRuns.length > 0 ? (
              <button
                type="button"
                className="cf-btn cf-btn-secondary"
                onClick={() => {
                  const csv = buildRunMetadataCsv(campaignId, allRuns);
                  triggerCsvDownload(`contextfence-runs-${campaignId.slice(0, 8)}.csv`, csv);
                  setExportStatus(
                    `Exported CSV metadata for ${allRuns.length} persisted run(s) with zero document body content.`,
                  );
                }}
              >
                <Download size={15} aria-hidden="true" />
                <span>Export CSV metadata</span>
              </button>
            ) : null}
            <button
              type="button"
              className="cf-btn cf-btn-secondary"
              onClick={() => void loadHistory()}
            >
              <RefreshCw size={15} aria-hidden="true" />
              <span>Refresh history</span>
            </button>
          </div>
        }
      />

      {exportStatus ? (
        <div className="cf-banner cf-banner-info" role="status">
          <span>{exportStatus}</span>
        </div>
      ) : null}

      {cycles.length === 0 ? (
        <EmptyState
          title="No genuine test cycles recorded yet"
          description="ContextFence never displays synthetic or preloaded history. Start a cycle and have participants execute access tests first."
          icon={<History size={22} />}
          action={
            onNavigate ? (
              <button
                type="button"
                className="cf-btn cf-btn-primary"
                onClick={() => onNavigate(`/campaigns/${campaignId}/run`)}
              >
                Go to Run My Access Test
              </button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="cf-grid-2">
            <div className="cf-card cf-stack-sm">
              <div className="cf-card-header">
                <h2>Persisted test cycles</h2>
                <StatusBadge label={`${cycles.length} cycle(s)`} variant="info" />
              </div>

              <div className="cf-stack-sm">
                {cycles.map((cycle) => {
                  const isSelected = cycle.id === selectedCycleId;
                  return (
                    <button
                      key={cycle.id}
                      type="button"
                      className={`cf-timeline-item ${isSelected ? "cf-timeline-item-active" : ""}`}
                      style={{ textAlign: "left", cursor: "pointer" }}
                      aria-pressed={isSelected}
                      onClick={() => {
                        setSelectedCycleId(cycle.id);
                        setInspectedRun(null);
                      }}
                    >
                      <div className="cf-row-between" style={{ width: "100%" }}>
                        <span className="cf-mono" style={{ fontWeight: 600 }}>
                          {cycle.id.slice(0, 8)}
                        </span>
                        <div className="cf-row">
                          <StatusBadge
                            label={cycle.status}
                            variant={cycleStatusVariant(cycle.status)}
                            kind="status"
                          />
                          {cycle.latestOutcome ? (
                            <StatusBadge
                              label={cycle.latestOutcome}
                              variant={outcomeToVariant(cycle.latestOutcome)}
                              kind="outcome"
                            />
                          ) : null}
                        </div>
                      </div>
                      <span className="cf-hint">
                        Started {formatTimestamp(cycle.startedAt)}
                        {cycle.completedAt
                          ? ` · Completed ${formatTimestamp(cycle.completedAt)}`
                          : ""}{" "}
                        · {cycle.runCount} recorded run(s)
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="cf-card cf-stack-sm">
              <div className="cf-card-header">
                <div>
                  <h2>Before / after visibility diff</h2>
                  <p className="cf-hint">
                    Compare two persisted participant runs to surface regressions cleanly.
                  </p>
                </div>
                <GitCompare size={18} aria-hidden="true" />
              </div>

              {allRuns.length < 2 ? (
                <EmptyState
                  title="At least two persisted runs needed"
                  description="Run at least two genuine tests (such as baseline and post-ACL change) before running a side-by-side comparison."
                />
              ) : (
                <div className="cf-stack-sm">
                  <div className="cf-form-grid">
                    <div className="cf-field">
                      <label className="cf-label" htmlFor={earlierSelectId}>
                        Earlier baseline run
                      </label>
                      <select
                        id={earlierSelectId}
                        className="cf-select"
                        value={earlierRunId}
                        onChange={(e) => setEarlierRunId(e.target.value)}
                      >
                        {allRuns.map((run) => (
                          <option key={run.runId} value={run.runId}>
                            {run.participantLabel} — {formatTimestamp(run.requestTime)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="cf-field">
                      <label className="cf-label" htmlFor={laterSelectId}>
                        Later comparison run
                      </label>
                      <select
                        id={laterSelectId}
                        className="cf-select"
                        value={laterRunId}
                        onChange={(e) => setLaterRunId(e.target.value)}
                      >
                        {allRuns.map((run) => (
                          <option key={run.runId} value={run.runId}>
                            {run.participantLabel} — {formatTimestamp(run.requestTime)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {compareError ? (
                    <div className="cf-banner cf-banner-error" role="alert">
                      <span>{compareError}</span>
                    </div>
                  ) : null}

                  <div>
                    <button
                      type="button"
                      className="cf-btn cf-btn-primary"
                      disabled={comparing}
                      onClick={() => void handleCompareRuns()}
                    >
                      <GitCompare size={15} aria-hidden="true" />
                      <span>{comparing ? "Comparing…" : "Compare runs"}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {comparison ? (
            <div className="cf-card cf-stack-sm">
              <div className="cf-card-header">
                <div>
                  <h2>Per-canary comparison diff</h2>
                  <p className="cf-hint">
                    {comparison.earlierRun.participantLabel} (
                    {formatTimestamp(comparison.earlierRun.requestTime)}) →{" "}
                    {comparison.laterRun.participantLabel} (
                    {formatTimestamp(comparison.laterRun.requestTime)})
                  </p>
                </div>
                <div className="cf-row">
                  <label className="cf-checkbox-row" style={{ minHeight: "32px" }}>
                    <input
                      type="checkbox"
                      checked={showChangedOnly}
                      onChange={(e) => setShowChangedOnly(e.target.checked)}
                    />
                    <span>Changed only</span>
                  </label>
                  <StatusBadge
                    label={`${comparison.diffs.filter((d) => d.changed).length} change(s)`}
                    variant={comparison.diffs.some((d) => d.changed) ? "error" : "success"}
                  />
                </div>
              </div>
              {comparison.diffs.some((d) => d.changed && d.laterOutcome === "FAIL") ? (
                <div className="cf-banner cf-banner-error" role="status">
                  <AlertTriangle size={18} aria-hidden="true" />
                  <span>
                    Regression introduced:{" "}
                    {comparison.diffs.filter((d) => d.changed && d.laterOutcome === "FAIL").length}{" "}
                    canary document(s) transitioned to <strong>FAIL</strong> between selected runs.
                  </span>
                </div>
              ) : null}
              <DataTable
                caption="Visibility delta between selected runs"
                columns={diffColumns}
                rows={
                  showChangedOnly ? comparison.diffs.filter((d) => d.changed) : comparison.diffs
                }
                getRowKey={(row) => row.canaryId}
                emptyState={
                  <EmptyState
                    title="No visibility deltas matching filter"
                    description="Every evaluated canary retained the same visibility and outcome between these two runs."
                  />
                }
              />
            </div>
          ) : null}

          {selectedCycleResults ? (
            <DataTable
              caption={`Runs in cycle ${selectedCycleResults.cycle.id.slice(0, 8)}`}
              columns={runColumns}
              rows={selectedCycleResults.runs}
              getRowKey={(row) => row.runId}
              emptyState={
                <EmptyState
                  title="No participant runs in this cycle yet"
                  description="Only real signed-in participant sessions create test runs in a cycle."
                />
              }
            />
          ) : null}

          {inspectedRun ? (
            <RunEvidenceDetailCard
              runId={inspectedRun.runId}
              initialEvidence={inspectedRun}
              onClose={() => setInspectedRun(null)}
            />
          ) : null}

          {details?.role === "ADMIN" ? (
            <DataTable
              caption="Campaign governance audit log"
              columns={auditColumns}
              rows={auditEvents}
              getRowKey={(row) => row.id}
              emptyState={
                <EmptyState
                  title="No audit events recorded"
                  description="Governance mutations and executed tests appear here automatically."
                />
              }
            />
          ) : null}
        </>
      )}
    </section>
  );
}
