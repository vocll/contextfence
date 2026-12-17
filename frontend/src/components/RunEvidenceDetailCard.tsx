import { useCallback, useEffect, useState } from "react";
import { FileSearch, X } from "lucide-react";
import { api, normalizeApiError } from "../app/api";
import { formatTimestamp, runStatusVariant } from "../shared/format";
import type { ApiError, RunEvidenceView } from "../types/api";
import { ErrorState } from "./ErrorState";
import { OutcomeResultsPanel } from "./OutcomeResultsPanel";
import { Skeleton } from "./Skeleton";
import { StatusBadge } from "./StatusBadge";

export function RunEvidenceDetailCard({
  runId,
  initialEvidence,
  onClose,
}: {
  runId: string;
  initialEvidence?: RunEvidenceView;
  onClose?: () => void;
}) {
  const [evidence, setEvidence] = useState<RunEvidenceView | null>(
    initialEvidence?.runId === runId ? initialEvidence : null,
  );
  const [loading, setLoading] = useState(initialEvidence?.runId !== runId);
  const [error, setError] = useState<ApiError | null>(null);

  const loadEvidence = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.getRunEvidence({ runId });
      setEvidence(response);
    } catch (err) {
      setError(normalizeApiError(err));
    } finally {
      setLoading(false);
    }
  }, [runId]);

  useEffect(() => {
    if (initialEvidence?.runId === runId) {
      setEvidence(initialEvidence);
      setLoading(false);
      setError(null);
      return;
    }
    void loadEvidence();
  }, [initialEvidence, loadEvidence, runId]);

  return (
    <div className="cf-card cf-stack">
      <div className="cf-card-header">
        <div className="cf-row">
          <FileSearch size={18} aria-hidden="true" />
          <div>
            <h2>Run evidence detail</h2>
            <p className="cf-hint cf-mono">Run ID: {runId}</p>
          </div>
        </div>
        {onClose ? (
          <button
            type="button"
            className="cf-btn cf-btn-ghost cf-btn-sm"
            aria-label="Close evidence detail"
            onClick={onClose}
          >
            <X size={15} aria-hidden="true" />
            <span>Close</span>
          </button>
        ) : null}
      </div>

      {loading ? (
        <div className="cf-stack-sm" aria-busy="true">
          <Skeleton height={20} width="45%" />
          <Skeleton height={80} />
        </div>
      ) : error ? (
        <ErrorState
          title="Unable to load stored run evidence"
          message={error.message}
          code={error.code}
          onRetry={error.retryable ? () => void loadEvidence() : undefined}
        />
      ) : evidence ? (
        <>
          <dl className="cf-meta-list">
            <div className="cf-meta-item">
              <dt>Authenticated tester</dt>
              <dd>
                <strong>{evidence.participantLabel}</strong>
                <div className="cf-hint cf-mono">{evidence.authenticatedAccountId}</div>
              </dd>
            </div>

            <div className="cf-meta-item">
              <dt>Query key / version</dt>
              <dd className="cf-mono">{evidence.queryKeyVersion}</dd>
            </div>

            <div className="cf-meta-item">
              <dt>Request timestamp</dt>
              <dd>{formatTimestamp(evidence.requestTime)}</dd>
            </div>

            <div className="cf-meta-item">
              <dt>Execution status</dt>
              <dd>
                <div className="cf-row">
                  <StatusBadge
                    label={evidence.status}
                    variant={runStatusVariant(evidence.status)}
                    kind="status"
                  />
                  {evidence.errorCode ? (
                    <span className="cf-badge cf-badge-error cf-mono">{evidence.errorCode}</span>
                  ) : null}
                </div>
              </dd>
            </div>
          </dl>

          <OutcomeResultsPanel
            caption="Persisted per-canary run evidence"
            positiveControlSatisfied={evidence.positiveControlSatisfied}
            results={evidence.results}
          />
        </>
      ) : null}
    </div>
  );
}
