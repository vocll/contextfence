import { useCallback, useEffect, useState } from "react";
import { CheckSquare, PlayCircle, PlusCircle, ShieldCheck, UserCheck } from "lucide-react";
import { api, normalizeApiError } from "../app/api";
import { useAppContext } from "../app/AppProvider";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { OutcomeResultsPanel } from "../components/OutcomeResultsPanel";
import { PageHeader } from "../components/PageHeader";
import { RunEvidenceDetailCard } from "../components/RunEvidenceDetailCard";
import { PageSkeleton, Skeleton } from "../components/Skeleton";
import {
  StatusBadge,
  checkpointDisplayLabel,
  checkpointToVariant,
  outcomeToVariant,
} from "../components/StatusBadge";
import { cycleStatusVariant, describeErrorNextAction, formatTimestamp } from "../shared/format";
import type { AccessTestResponse, ApiError, CampaignDetails, CycleSummaryView } from "../types/api";

const BOUNDED_TIMEOUT_HINT_MS = 10000;

export function RunAccessTestPage({
  campaignId,
  onNavigate,
}: {
  campaignId: string;
  onNavigate?: (path: string) => void;
}) {
  const { currentUser, pushToast } = useAppContext();
  const [details, setDetails] = useState<CampaignDetails | null>(null);
  const [cycles, setCycles] = useState<CycleSummaryView[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<ApiError | null>(null);

  const [startingCycle, setStartingCycle] = useState(false);
  const [finalizingCycle, setFinalizingCycle] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [actionError, setActionError] = useState<ApiError | null>(null);
  const [latestRunResponse, setLatestRunResponse] = useState<AccessTestResponse | null>(null);
  const [inspectingEvidence, setInspectingEvidence] = useState(false);

  const loadRunContext = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [campaignDetails, cycleList] = await Promise.all([
        api.getCampaignDetails({ campaignId }),
        api.listCycles({ campaignId }),
      ]);
      setDetails(campaignDetails);
      setCycles(cycleList);
    } catch (error) {
      setLoadError(normalizeApiError(error));
    } finally {
      setLoading(false);
    }
  }, [campaignId]);

  useEffect(() => {
    void loadRunContext();
  }, [loadRunContext]);

  useEffect(() => {
    if (!executing) {
      setElapsedMs(0);
      return;
    }
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setElapsedMs(Date.now() - startedAt);
    }, 250);
    return () => window.clearInterval(timer);
  }, [executing]);

  const activeCycle =
    cycles.find((cycle) => cycle.status === "RUNNING") ?? details?.activeCycle ?? cycles[0];
  const canExecuteCycle = activeCycle?.status === "RUNNING";
  const activeParticipants = details?.participants.filter((p) => p.active) ?? [];
  const activeCanaries = details?.canaries.filter((c) => c.active) ?? [];
  const positiveControls = activeCanaries.filter((c) => c.isPositiveControl);
  const matrixReady =
    activeParticipants.length > 0 &&
    activeCanaries.length > 0 &&
    (details?.expectationCount ?? 0) >= activeParticipants.length * activeCanaries.length;
  const isAssignedParticipant =
    Boolean(currentUser?.assignedCampaignIds.includes(campaignId)) &&
    details?.campaign.status !== "ARCHIVED";

  const handleStartCycle = async () => {
    setStartingCycle(true);
    setActionError(null);
    try {
      const cycle = await api.startCycle({ campaignId });
      await loadRunContext();
      pushToast({
        tone: "success",
        title: "Test cycle started",
        detail: `Cycle ${cycle.id.slice(0, 8)} is now active for participant execution.`,
      });
    } catch (error) {
      setActionError(normalizeApiError(error));
    } finally {
      setStartingCycle(false);
    }
  };

  const handleFinalizeCycle = async () => {
    if (!activeCycle) return;
    setFinalizingCycle(true);
    setActionError(null);
    try {
      const finalized = await api.finalizeCycle({ cycleId: activeCycle.id });
      await loadRunContext();
      pushToast({
        tone: "info",
        title: "Cycle finalized",
        detail: `Recorded cycle status: ${finalized.status}.`,
      });
    } catch (error) {
      setActionError(normalizeApiError(error));
    } finally {
      setFinalizingCycle(false);
    }
  };

  const handleRunMyTest = async () => {
    if (!activeCycle || executing) return;
    setExecuting(true);
    setActionError(null);

    try {
      // Strictly transmits only cycleId; Forge invocation context binds caller identity.
      const response = await api.runMyAccessTest({ cycleId: activeCycle.id });
      setLatestRunResponse(response);
      setInspectingEvidence(false);
      await loadRunContext();
      pushToast({
        tone:
          response.outcome === "FAIL" ? "error" : response.outcome === "PASS" ? "success" : "info",
        title: `Access test completed: ${response.outcome}`,
        detail: `Evaluated ${response.results.length} active canary document(s).`,
      });
    } catch (error) {
      setActionError(normalizeApiError(error));
    } finally {
      setExecuting(false);
    }
  };

  if (loading) {
    return (
      <section className="cf-stack">
        <PageHeader
          title="Run My Access Test"
          subtitle="Loading active campaign cycle, signed-in identity, and positive-control state."
        />
        <PageSkeleton />
      </section>
    );
  }

  if (loadError) {
    return (
      <section className="cf-stack">
        <PageHeader title="Run My Access Test" />
        <ErrorState
          title="Unable to load execution context"
          message={loadError.message}
          code={loadError.code}
          onRetry={loadError.retryable ? () => void loadRunContext() : undefined}
        />
      </section>
    );
  }

  if (!details) {
    return null;
  }

  return (
    <section className="cf-stack">
      <PageHeader
        title="Run My Access Test"
        subtitle="Execute a fresh Teamwork Graph visibility query bound strictly to your signed-in Atlassian session."
        actions={
          onNavigate ? (
            <div className="cf-row">
              <button
                type="button"
                className="cf-btn cf-btn-secondary"
                onClick={() => onNavigate(`/campaigns/${campaignId}/history`)}
              >
                Regression History
              </button>
              <button
                type="button"
                className="cf-btn cf-btn-secondary"
                onClick={() => onNavigate(`/campaigns/${campaignId}`)}
              >
                Campaign Setup
              </button>
            </div>
          ) : undefined
        }
      />

      <div className="cf-card cf-stack">
        <div className="cf-card-header">
          <div>
            <h2>{details.campaign.name}</h2>
            <p className="cf-hint">
              Your access test sends only the active cycle ID; the backend reads your Atlassian
              account directly from Forge authentication context.
            </p>
          </div>
          {activeCycle ? (
            <StatusBadge
              label={`Cycle ${activeCycle.status}`}
              variant={cycleStatusVariant(activeCycle.status)}
              kind="status"
            />
          ) : (
            <StatusBadge label="No active cycle" variant="neutral" />
          )}
        </div>

        <dl className="cf-meta-list">
          <div className="cf-meta-item">
            <dt>Signed-in Atlassian identity</dt>
            <dd className="cf-mono">{currentUser?.accountId ?? "Unavailable"}</dd>
          </div>
          <div className="cf-meta-item">
            <dt>Participant eligibility</dt>
            <dd>
              {isAssignedParticipant ? (
                <StatusBadge label="Assigned active participant" variant="success" />
              ) : (
                <StatusBadge label="Not assigned as active participant" variant="warning" />
              )}
            </dd>
          </div>
          <div className="cf-meta-item">
            <dt>Positive-control baseline</dt>
            <dd>
              {positiveControls.length > 0 ? (
                <div className="cf-stack-sm" style={{ gap: "6px" }}>
                  <div className="cf-row">
                    <StatusBadge
                      label={`${positiveControls.length} shared control(s)`}
                      variant="info"
                    />
                    {positiveControls.map((control) => (
                      <StatusBadge
                        key={control.id}
                        label={`${control.label}: ${checkpointDisplayLabel(control.checkpointType)}`}
                        variant={checkpointToVariant(control.checkpointType)}
                        kind="checkpoint"
                      />
                    ))}
                  </div>
                </div>
              ) : (
                <StatusBadge label="Missing positive-control canary" variant="warning" />
              )}
            </dd>
          </div>
          <div className="cf-meta-item">
            <dt>Expected matrix status</dt>
            <dd>
              <StatusBadge
                label={matrixReady ? "Matrix complete" : "Matrix incomplete"}
                variant={matrixReady ? "success" : "warning"}
              />
            </dd>
          </div>
        </dl>

        {!isAssignedParticipant ? (
          <div className="cf-banner cf-banner-warning" role="status">
            <UserCheck size={18} aria-hidden="true" />
            <span>
              Your signed-in account (<span className="cf-mono">{currentUser?.accountId}</span>) is
              not assigned as an active participant in this campaign. Assign your own account in{" "}
              Campaign Setup or sign in as one of the assigned users to execute this session.
            </span>
          </div>
        ) : null}

        {positiveControls.length === 0 ? (
          <div className="cf-banner cf-banner-warning cf-row-between" role="status">
            <div className="cf-row">
              <ShieldCheck size={18} aria-hidden="true" />
              <span>
                No positive-control canary is configured. Absent documents will be classified as{" "}
                <strong>INCONCLUSIVE</strong> rather than verified PASS.
              </span>
            </div>
            {onNavigate ? (
              <button
                type="button"
                className="cf-btn cf-btn-secondary cf-btn-sm"
                onClick={() => onNavigate(`/campaigns/${campaignId}/canaries`)}
              >
                Open Canary Registry
              </button>
            ) : null}
          </div>
        ) : null}

        {actionError ? (
          <div className="cf-banner cf-banner-error" role="alert">
            <div className="cf-stack-sm" style={{ gap: "4px" }}>
              <span>
                <strong>{actionError.code}:</strong> {actionError.message}
              </span>
              {describeErrorNextAction(actionError.code) ? (
                <span className="cf-hint" style={{ color: "inherit" }}>
                  Next action: {describeErrorNextAction(actionError.code)}
                </span>
              ) : null}
            </div>
          </div>
        ) : null}

        {!activeCycle || !canExecuteCycle ? (
          <EmptyState
            title="No running test cycle"
            description={
              matrixReady
                ? "Start a test cycle so each assigned participant can execute a fresh Teamwork Graph access test in their own browser session."
                : "Complete Campaign Setup (active participants, active canaries, and full expected visibility matrix) before starting a cycle."
            }
            action={
              matrixReady ? (
                <button
                  type="button"
                  className="cf-btn cf-btn-primary"
                  disabled={startingCycle || details.campaign.status === "ARCHIVED"}
                  onClick={() => void handleStartCycle()}
                >
                  <PlusCircle size={16} aria-hidden="true" />
                  <span>{startingCycle ? "Starting cycle…" : "Start new test cycle"}</span>
                </button>
              ) : onNavigate ? (
                <button
                  type="button"
                  className="cf-btn cf-btn-secondary"
                  onClick={() => onNavigate(`/campaigns/${campaignId}`)}
                >
                  Open Campaign Setup
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="cf-card-muted cf-row-between">
            <div>
              <strong>Active Cycle: </strong>
              <span className="cf-mono">{activeCycle.id}</span>
              <div className="cf-hint">
                Started {formatTimestamp(activeCycle.startedAt)} · {activeCycle.runCount} recorded
                run(s)
              </div>
            </div>

            <div className="cf-row">
              <button
                type="button"
                className="cf-btn cf-btn-primary"
                disabled={executing || !isAssignedParticipant}
                onClick={() => void handleRunMyTest()}
              >
                <PlayCircle size={16} aria-hidden="true" />
                <span>{executing ? "Running Teamwork Graph check…" : "Run my access test"}</span>
              </button>

              <button
                type="button"
                className="cf-btn cf-btn-secondary"
                disabled={finalizingCycle || executing}
                onClick={() => void handleFinalizeCycle()}
              >
                <CheckSquare size={15} aria-hidden="true" />
                <span>{finalizingCycle ? "Finalizing…" : "Finalize cycle"}</span>
              </button>
            </div>
          </div>
        )}

        {executing ? (
          <div className="cf-card-muted cf-stack-sm" aria-live="polite" aria-busy="true">
            <div className="cf-row-between">
              <strong>
                Executing authenticated Teamwork Graph query as{" "}
                <span className="cf-mono">{currentUser?.accountId}</span>…
              </strong>
              <span className="cf-hint">
                Elapsed {(elapsedMs / 1000).toFixed(1)}s (bounded timeout ~
                {BOUNDED_TIMEOUT_HINT_MS / 1000}s)
              </span>
            </div>
            <Skeleton height={18} width="60%" />
            <Skeleton height={18} width="90%" />
            <Skeleton height={18} width="75%" />
          </div>
        ) : null}
      </div>

      {latestRunResponse ? (
        <div className="cf-card cf-stack-sm">
          <div className="cf-row-between">
            <div>
              <h2>Latest execution result</h2>
              <p className="cf-hint">
                Authenticated tester: <strong>{latestRunResponse.authenticatedUserLabel}</strong> ·
                Query <span className="cf-mono">{latestRunResponse.queryKeyVersion}</span> ·{" "}
                {formatTimestamp(latestRunResponse.requestTime)}
              </p>
            </div>
            <div className="cf-row">
              <button
                type="button"
                className="cf-btn cf-btn-secondary cf-btn-sm"
                onClick={() => setInspectingEvidence((prev) => !prev)}
              >
                {inspectingEvidence ? "Hide stored evidence" : "Inspect stored evidence"}
              </button>
              <StatusBadge
                label={latestRunResponse.outcome}
                variant={outcomeToVariant(latestRunResponse.outcome)}
                kind="outcome"
              />
            </div>
          </div>
          <OutcomeResultsPanel
            caption="Per-canary deterministic visibility evaluation"
            outcome={latestRunResponse.outcome}
            positiveControlSatisfied={latestRunResponse.positiveControlSatisfied}
            results={latestRunResponse.results}
          />
          {inspectingEvidence ? (
            <RunEvidenceDetailCard
              runId={latestRunResponse.runId}
              onClose={() => setInspectingEvidence(false)}
            />
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
