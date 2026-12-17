import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  PlayCircle,
  Plus,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { api, normalizeApiError } from "../app/api";
import { useAppContext } from "../app/AppProvider";
import { DataTable, type DataTableColumn } from "../components/DataTable";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { PageHeader } from "../components/PageHeader";
import { PageSkeleton } from "../components/Skeleton";
import {
  StatusBadge,
  checkpointDisplayLabel,
  checkpointToVariant,
  outcomeToVariant,
} from "../components/StatusBadge";
import {
  campaignStatusVariant,
  cycleStatusVariant,
  describeReasonCode,
  formatTimestamp,
  formatVisibilityLabel,
} from "../shared/format";
import type {
  ApiError,
  CampaignDetails,
  CampaignSummary,
  CanaryView,
  CycleResultsView,
  ParticipantView,
} from "../types/api";

interface VerifiedRegressionRow {
  key: string;
  runId: string;
  participantLabel: string;
  canaryLabel: string;
  expectedVisible: boolean;
  observedVisible: boolean | null;
  reasonCode: string;
  requestTime: string;
}

export function OverviewPage({
  activeCampaignId,
  onSelectCampaign,
  onCreateCampaign,
  onNavigate,
}: {
  activeCampaignId?: string;
  onSelectCampaign: (campaignId: string) => void;
  onCreateCampaign: () => void;
  onNavigate?: (path: string) => void;
}) {
  const { campaigns, currentUser, refreshBootstrap } = useAppContext();
  const [inspectedId, setInspectedId] = useState<string | undefined>(
    activeCampaignId ?? campaigns[0]?.id,
  );
  const [details, setDetails] = useState<CampaignDetails | null>(null);
  const [cycleResults, setCycleResults] = useState<CycleResultsView | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [detailsError, setDetailsError] = useState<ApiError | null>(null);

  useEffect(() => {
    if (activeCampaignId && campaigns.some((c) => c.id === activeCampaignId)) {
      setInspectedId(activeCampaignId);
      return;
    }
    if (!inspectedId || !campaigns.some((c) => c.id === inspectedId)) {
      setInspectedId(campaigns[0]?.id);
    }
  }, [activeCampaignId, campaigns, inspectedId]);

  const loadSnapshot = useCallback(async (campaignId: string) => {
    setLoadingDetails(true);
    setDetailsError(null);
    setCycleResults(null);

    try {
      const nextDetails = await api.getCampaignDetails({ campaignId });
      setDetails(nextDetails);

      if (nextDetails.activeCycle) {
        try {
          const results = await api.getCycleResults({ cycleId: nextDetails.activeCycle.id });
          setCycleResults(results);
        } catch {
          // Preserve campaign details even if cycle results fail to load independently.
          setCycleResults(null);
        }
      }
    } catch (error) {
      setDetails(null);
      setDetailsError(normalizeApiError(error));
    } finally {
      setLoadingDetails(false);
    }
  }, []);

  useEffect(() => {
    if (inspectedId) {
      void loadSnapshot(inspectedId);
    } else {
      setDetails(null);
      setCycleResults(null);
      setDetailsError(null);
    }
  }, [inspectedId, loadSnapshot]);

  const verifiedRegressions: VerifiedRegressionRow[] = (cycleResults?.runs ?? []).flatMap((run) =>
    run.results
      .filter((item) => item.outcome === "FAIL")
      .map((item) => ({
        key: `${run.runId}::${item.canaryId}`,
        runId: run.runId,
        participantLabel: run.participantLabel,
        canaryLabel: item.label,
        expectedVisible: item.expectedVisible,
        observedVisible: item.observedVisible,
        reasonCode: item.reasonCode,
        requestTime: run.requestTime,
      })),
  );

  const inconclusiveCount = (cycleResults?.runs ?? []).reduce(
    (sum, run) => sum + run.results.filter((item) => item.outcome === "INCONCLUSIVE").length,
    0,
  );

  const navigateTo = (path: string) => {
    if (onNavigate) {
      onNavigate(path);
    } else if (path.startsWith("/campaigns/") && path.split("/").length === 3) {
      onSelectCampaign(path.split("/")[2]!);
    }
  };

  const campaignColumns: DataTableColumn<CampaignSummary>[] = [
    {
      key: "name",
      header: "Campaign",
      render: (row) => (
        <div className="cf-stack-sm" style={{ gap: "4px" }}>
          <span style={{ fontWeight: 600 }}>{row.name}</span>
          <span className="cf-hint cf-mono">{row.id}</span>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <StatusBadge label={row.status} variant={campaignStatusVariant(row.status)} kind="status" />
      ),
    },
    {
      key: "counts",
      header: "Scope",
      render: (row) => `${row.participantCount} participants / ${row.canaryCount} canaries`,
    },
    {
      key: "outcome",
      header: "Latest outcome",
      render: (row) =>
        row.latestOutcome ? (
          <StatusBadge
            label={row.latestOutcome}
            variant={outcomeToVariant(row.latestOutcome)}
            kind="outcome"
          />
        ) : (
          <StatusBadge label="No runs yet" variant="neutral" />
        ),
    },
    {
      key: "updated",
      header: "Updated",
      render: (row) => formatTimestamp(row.updatedAt),
    },
    {
      key: "actions",
      header: "Actions",
      render: (row) => (
        <div className="cf-row">
          <button
            type="button"
            className="cf-btn cf-btn-ghost cf-btn-sm"
            onClick={() => setInspectedId(row.id)}
          >
            Inspect
          </button>
          <button
            type="button"
            className="cf-btn cf-btn-secondary cf-btn-sm"
            onClick={() => onSelectCampaign(row.id)}
          >
            Setup
          </button>
          <button
            type="button"
            className="cf-btn cf-btn-primary cf-btn-sm"
            onClick={() => navigateTo(`/campaigns/${row.id}/run`)}
          >
            Run test
          </button>
        </div>
      ),
    },
  ];

  const participantColumns: DataTableColumn<ParticipantView>[] = [
    {
      key: "label",
      header: "Participant",
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600 }}>{row.displayLabel}</div>
          <div className="cf-hint">{row.roleLabel}</div>
        </div>
      ),
    },
    {
      key: "state",
      header: "Assignment",
      render: (row) => (
        <StatusBadge
          label={row.active ? "Active" : "Inactive"}
          variant={row.active ? "info" : "neutral"}
        />
      ),
    },
    {
      key: "cycleRun",
      header: "Latest cycle execution",
      render: (row) =>
        row.hasRunInActiveCycle ? (
          <StatusBadge label="Executed" variant="success" kind="outcome" />
        ) : (
          <StatusBadge label="Awaiting user session" variant="warning" />
        ),
    },
  ];

  const canaryColumns: DataTableColumn<CanaryView>[] = [
    {
      key: "label",
      header: "Canary document",
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600 }}>{row.label}</div>
          <div className="cf-hint cf-mono">{row.externalObjectIdMasked}</div>
        </div>
      ),
    },
    {
      key: "role",
      header: "Control role",
      render: (row) =>
        row.isPositiveControl ? (
          <StatusBadge label="Positive control" variant="info" />
        ) : (
          <StatusBadge label="Restricted / Policy check" variant="neutral" />
        ),
    },
    {
      key: "checkpoint",
      header: "Freshness checkpoint",
      render: (row) => (
        <StatusBadge
          label={checkpointDisplayLabel(row.checkpointType)}
          variant={checkpointToVariant(row.checkpointType)}
          kind="checkpoint"
        />
      ),
    },
    {
      key: "confirmedAt",
      header: "Last confirmed",
      render: (row) => formatTimestamp(row.lastConfirmedIndexAt),
    },
  ];

  const regressionColumns: DataTableColumn<VerifiedRegressionRow>[] = [
    {
      key: "canary",
      header: "Canary document",
      render: (row) => <span style={{ fontWeight: 600 }}>{row.canaryLabel}</span>,
    },
    {
      key: "participant",
      header: "Participant",
      render: (row) => row.participantLabel,
    },
    {
      key: "comparison",
      header: "Expected vs Observed",
      render: (row) =>
        `Expected ${formatVisibilityLabel(row.expectedVisible)} / Observed ${formatVisibilityLabel(row.observedVisible)}`,
    },
    {
      key: "reason",
      header: "Verified failure reason",
      render: (row) => (
        <div className="cf-stack-sm" style={{ gap: "4px" }}>
          <StatusBadge label={row.reasonCode} variant="error" kind="outcome" />
          <span className="cf-hint">{describeReasonCode(row.reasonCode)}</span>
        </div>
      ),
    },
    {
      key: "time",
      header: "Observed at",
      render: (row) => formatTimestamp(row.requestTime),
    },
  ];

  const activeParticipants = details?.participants.filter((p) => p.active) ?? [];
  const executedParticipants = activeParticipants.filter((p) => p.hasRunInActiveCycle).length;
  const activeCanaries = details?.canaries.filter((c) => c.active) ?? [];
  const attestedCanaries = activeCanaries.filter((c) => c.checkpointType !== "UNKNOWN").length;
  // Overlay freshly fetched campaign details onto cached bootstrap rows so post-run navigation shows current status without refetching all campaigns.
  const displayedCampaigns = details
    ? campaigns.map((item) => (item.id === details.campaign.id ? details.campaign : item))
    : campaigns;

  return (
    <section className="cf-stack">
      <PageHeader
        title="Overview"
        subtitle="Monitor active visibility test campaigns, participant progress, freshness checkpoints, and persisted regressions."
        actions={
          <div className="cf-row">
            <button
              type="button"
              className="cf-btn cf-btn-secondary"
              onClick={() => void refreshBootstrap()}
            >
              <RefreshCw size={15} aria-hidden="true" />
              <span>Refresh</span>
            </button>
            <button type="button" className="cf-btn cf-btn-primary" onClick={onCreateCampaign}>
              <Plus size={16} aria-hidden="true" />
              <span>New campaign</span>
            </button>
          </div>
        }
      />

      {campaigns.length === 0 ? (
        <EmptyState
          title="No campaigns configured yet"
          description={
            currentUser?.isAdmin
              ? "Create your first campaign to register real Atlassian participants, canary documents, and the expected visibility matrix."
              : "You are not assigned to any visibility campaigns yet. Ask a campaign administrator to add your account."
          }
          action={
            <button type="button" className="cf-btn cf-btn-primary" onClick={onCreateCampaign}>
              <Plus size={16} aria-hidden="true" />
              <span>Create first campaign</span>
            </button>
          }
        />
      ) : (
        <>
          <DataTable
            caption="Workspace visibility campaigns"
            columns={campaignColumns}
            rows={displayedCampaigns}
            getRowKey={(row) => row.id}
          />

          {loadingDetails ? <PageSkeleton /> : null}

          {!loadingDetails && detailsError ? (
            <ErrorState
              title="Unable to load campaign snapshot"
              message={detailsError.message}
              code={detailsError.code}
              onRetry={
                detailsError.retryable && inspectedId
                  ? () => void loadSnapshot(inspectedId)
                  : undefined
              }
            />
          ) : null}

          {!loadingDetails && !detailsError && details ? (
            <div className="cf-stack">
              <div className="cf-card">
                <div className="cf-card-header">
                  <div>
                    <h2>{details.campaign.name}</h2>
                    <p className="cf-hint">
                      Your campaign access role: <strong>{details.role}</strong> · Matrix cells:{" "}
                      <strong>{details.expectationCount}</strong>
                    </p>
                  </div>
                  <div className="cf-row">
                    <button
                      type="button"
                      className="cf-btn cf-btn-secondary cf-btn-sm"
                      onClick={() => navigateTo(`/campaigns/${details.campaign.id}/history`)}
                    >
                      Regression history
                    </button>
                    <button
                      type="button"
                      className="cf-btn cf-btn-primary cf-btn-sm"
                      onClick={() => navigateTo(`/campaigns/${details.campaign.id}/run`)}
                    >
                      <PlayCircle size={15} aria-hidden="true" />
                      <span>Run my access test</span>
                    </button>
                  </div>
                </div>

                <div className="cf-kpi-grid">
                  <div className="cf-kpi-card">
                    <div className="cf-stat-label">Most recent genuine cycle</div>
                    <div className="cf-stat-value">
                      {details.activeCycle ? (
                        <StatusBadge
                          label={details.activeCycle.status}
                          variant={cycleStatusVariant(details.activeCycle.status)}
                          kind="status"
                        />
                      ) : (
                        <StatusBadge label="No cycle started" variant="neutral" />
                      )}
                    </div>
                    <p className="cf-hint" style={{ marginTop: "8px" }}>
                      {details.activeCycle
                        ? `Started ${formatTimestamp(details.activeCycle.startedAt)}`
                        : "Start a cycle once setup and matrix are complete."}
                    </p>
                  </div>

                  <div className="cf-kpi-card">
                    <div className="cf-stat-label">Latest persisted outcome</div>
                    <div className="cf-stat-value">
                      {details.activeCycle?.latestOutcome ? (
                        <StatusBadge
                          label={details.activeCycle.latestOutcome}
                          variant={outcomeToVariant(details.activeCycle.latestOutcome)}
                          kind="outcome"
                        />
                      ) : (
                        <StatusBadge label="Pending execution" variant="neutral" />
                      )}
                    </div>
                    <p className="cf-hint" style={{ marginTop: "8px" }}>
                      {details.activeCycle
                        ? `${details.activeCycle.runCount} recorded participant run(s)`
                        : "Only genuine browser sessions create runs."}
                    </p>
                  </div>

                  <div className="cf-kpi-card">
                    <div className="cf-stat-label">Participant progress</div>
                    <div className="cf-stat-value">
                      {executedParticipants} / {activeParticipants.length}
                    </div>
                    <p className="cf-hint" style={{ marginTop: "8px" }}>
                      Active participants executed in latest cycle
                    </p>
                  </div>

                  <div className="cf-kpi-card">
                    <div className="cf-stat-label">Checkpoint readiness</div>
                    <div className="cf-stat-value">
                      {attestedCanaries} / {activeCanaries.length}
                    </div>
                    <p className="cf-hint" style={{ marginTop: "8px" }}>
                      {activeCanaries.some((c) => c.isPositiveControl)
                        ? `${activeCanaries.filter((c) => c.isPositiveControl).length} positive control(s) configured`
                        : "Missing shared positive-control canary"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="cf-card">
                <div className="cf-card-header">
                  <h2>Verified regressions in latest cycle</h2>
                  <ShieldCheck size={18} aria-hidden="true" />
                </div>

                {!details.activeCycle || (cycleResults?.runs.length ?? 0) === 0 ? (
                  <EmptyState
                    title="No persisted test runs in the latest cycle"
                    description="ContextFence never displays synthetic or preloaded findings. Start a cycle and have each assigned user run their own access test."
                    action={
                      <button
                        type="button"
                        className="cf-btn cf-btn-primary"
                        onClick={() => navigateTo(`/campaigns/${details.campaign.id}/run`)}
                      >
                        Go to Run My Access Test
                      </button>
                    }
                  />
                ) : verifiedRegressions.length > 0 ? (
                  <div className="cf-stack-sm">
                    <div className="cf-banner cf-banner-error" role="status">
                      <AlertTriangle size={18} aria-hidden="true" />
                      <span>
                        <strong>{verifiedRegressions.length}</strong> verified visibility regression
                        finding(s) recorded from genuine Teamwork Graph runs.
                      </span>
                    </div>
                    <DataTable
                      caption="Verified permission regressions"
                      columns={regressionColumns}
                      rows={verifiedRegressions}
                      getRowKey={(row) => row.key}
                    />
                  </div>
                ) : (
                  <div
                    className={`cf-banner ${
                      inconclusiveCount > 0 ? "cf-banner-warning" : "cf-banner-info"
                    }`}
                  >
                    <CheckCircle2 size={18} aria-hidden="true" />
                    <span>
                      {inconclusiveCount > 0
                        ? `Zero verified FAIL regressions were detected, but ${inconclusiveCount} canary check(s) remain INCONCLUSIVE due to checkpoint, positive-control, or query evidence limits.`
                        : "Zero verified regressions in the latest persisted cycle. All evaluated canaries matched expected visibility."}
                    </span>
                  </div>
                )}
              </div>

              <div className="cf-grid-2">
                <DataTable
                  caption="Active participants and latest run state"
                  columns={participantColumns}
                  rows={details.participants}
                  getRowKey={(row) => row.id}
                  emptyState={
                    <EmptyState
                      title="No participants assigned"
                      description="Assign genuine Atlassian accounts in Campaign Setup."
                      action={
                        <button
                          type="button"
                          className="cf-btn cf-btn-secondary"
                          onClick={() => onSelectCampaign(details.campaign.id)}
                        >
                          Open Campaign Setup
                        </button>
                      }
                    />
                  }
                />

                <DataTable
                  caption="Canary checkpoint freshness"
                  columns={canaryColumns}
                  rows={details.canaries}
                  getRowKey={(row) => row.id}
                  emptyState={
                    <EmptyState
                      title="No canaries registered"
                      description="Register connected external documents in the Canary Registry."
                      action={
                        <button
                          type="button"
                          className="cf-btn cf-btn-secondary"
                          onClick={() => navigateTo(`/campaigns/${details.campaign.id}/canaries`)}
                        >
                          Open Canary Registry
                        </button>
                      }
                    />
                  }
                />
              </div>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
