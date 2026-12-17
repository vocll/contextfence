import { useCallback, useEffect, useId, useState } from "react";
import { AlertTriangle, Grid3X3, Save } from "lucide-react";
import { api, normalizeApiError } from "../app/api";
import { useAppContext } from "../app/AppProvider";
import type { ApiError, CanaryView, ParticipantView, VisibilityCell } from "../types/api";
import { EmptyState } from "./EmptyState";
import { ErrorState } from "./ErrorState";
import { Skeleton } from "./Skeleton";
import { StatusBadge } from "./StatusBadge";

function cellKey(participantId: string, canaryId: string): string {
  return `${participantId}::${canaryId}`;
}

export function VisibilityMatrixPanel({
  campaignId,
  participants,
  canaries,
  isAdmin,
  isArchived,
  onNavigate,
  onSaved,
}: {
  campaignId: string;
  participants: readonly ParticipantView[];
  canaries: readonly CanaryView[];
  isAdmin: boolean;
  isArchived: boolean;
  onNavigate: (path: string) => void;
  onSaved: () => void | Promise<void>;
}) {
  const { pushToast, refreshBootstrap } = useAppContext();
  const [matrixMap, setMatrixMap] = useState<Map<string, boolean>>(() => new Map());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<ApiError | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const captionId = useId();
  const activeParticipants = participants.filter((p) => p.active);
  const activeCanaries = canaries.filter((c) => c.active);

  const loadMatrix = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const cells = await api.getVisibilityMatrix({ campaignId });
      const nextMap = new Map<string, boolean>();
      for (const cell of cells) {
        nextMap.set(cellKey(cell.participantId, cell.canaryId), cell.expectedVisible);
      }
      setMatrixMap(nextMap);
      setValidationError(null);
    } catch (error) {
      setLoadError(normalizeApiError(error));
    } finally {
      setLoading(false);
    }
  }, [campaignId]);

  useEffect(() => {
    void loadMatrix();
  }, [loadMatrix]);

  const setCellValue = (participantId: string, canaryId: string, expectedVisible: boolean) => {
    setMatrixMap((prev) => {
      const next = new Map(prev);
      next.set(cellKey(participantId, canaryId), expectedVisible);
      return next;
    });
    if (validationError) {
      setValidationError(null);
    }
  };

  const totalRequiredCells = activeParticipants.length * activeCanaries.length;
  const missingPairs: Array<{ participantLabel: string; canaryLabel: string }> = [];
  const expectations: VisibilityCell[] = [];

  for (const participant of activeParticipants) {
    for (const canary of activeCanaries) {
      const val = matrixMap.get(cellKey(participant.id, canary.id));
      if (val === undefined) {
        missingPairs.push({
          participantLabel: participant.displayLabel,
          canaryLabel: canary.label,
        });
      } else {
        expectations.push({
          participantId: participant.id,
          canaryId: canary.id,
          expectedVisible: val,
        });
      }
    }
  }

  const positiveControlHiddenWarning = activeCanaries.some(
    (c) =>
      c.isPositiveControl &&
      activeParticipants.some((p) => matrixMap.get(cellKey(p.id, c.id)) === false),
  );

  const handleSaveMatrix = async () => {
    if (missingPairs.length > 0) {
      setValidationError(
        `All ${totalRequiredCells} participant × canary cells require an explicit Visible or Hidden selection. Unset cells are never assumed hidden (${missingPairs.length} missing).`,
      );
      return;
    }

    setValidationError(null);
    setSaving(true);
    try {
      await api.saveVisibilityMatrix({ campaignId, expectations });
      await Promise.all([loadMatrix(), onSaved(), refreshBootstrap()]);
      pushToast({
        tone: "success",
        title: "Expected visibility matrix saved",
        detail: `Persisted ${expectations.length} explicit expectations.`,
      });
    } catch (error) {
      setValidationError(normalizeApiError(error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="cf-card cf-stack">
      <div className="cf-card-header">
        <div>
          <h2>Expected visibility matrix</h2>
          <p className="cf-hint">
            Specify whether each active participant is expected to see or not see every active
            canary document. Missing cells are rejected rather than assumed hidden.
          </p>
        </div>
        {totalRequiredCells > 0 ? (
          <StatusBadge
            label={`${expectations.length} / ${totalRequiredCells} explicit`}
            variant={missingPairs.length === 0 ? "success" : "warning"}
          />
        ) : null}
      </div>

      {loading ? (
        <div className="cf-stack-sm" aria-busy="true">
          <Skeleton height={24} width="40%" />
          <Skeleton height={120} />
        </div>
      ) : loadError ? (
        <ErrorState
          title="Unable to load visibility matrix"
          message={loadError.message}
          code={loadError.code}
          onRetry={loadError.retryable ? () => void loadMatrix() : undefined}
        />
      ) : activeParticipants.length === 0 || activeCanaries.length === 0 ? (
        <EmptyState
          title="Participants and active canaries required"
          description="Assign at least one active participant above and register active canaries before defining expected visibility rules."
          icon={<Grid3X3 size={22} />}
          action={
            activeCanaries.length === 0 ? (
              <button
                type="button"
                className="cf-btn cf-btn-secondary"
                onClick={() => onNavigate(`/campaigns/${campaignId}/canaries`)}
              >
                Open Canary Registry
              </button>
            ) : undefined
          }
        />
      ) : (
        <>
          {positiveControlHiddenWarning ? (
            <div className="cf-banner cf-banner-warning" role="status">
              <AlertTriangle size={18} aria-hidden="true" />
              <span>
                A shared positive-control canary is currently set to Hidden for at least one active
                participant. Positive controls must normally be expected Visible for every active
                participant.
              </span>
            </div>
          ) : null}

          {validationError ? (
            <div className="cf-banner cf-banner-error" role="alert">
              <span>{validationError}</span>
            </div>
          ) : null}

          <div tabIndex={0} role="region" aria-labelledby={captionId} className="cf-table-wrapper">
            <table className="cf-table">
              <caption id={captionId}>
                Expected visibility rules ({activeCanaries.length} canaries ×{" "}
                {activeParticipants.length} participants = {totalRequiredCells} cells)
              </caption>
              <thead>
                <tr>
                  <th scope="col">Canary document</th>
                  {activeParticipants.map((participant) => (
                    <th key={participant.id} scope="col">
                      <div>{participant.displayLabel}</div>
                      <span className="cf-hint" style={{ textTransform: "none", fontWeight: 400 }}>
                        {participant.roleLabel}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {activeCanaries.map((canary) => (
                  <tr key={canary.id}>
                    <th scope="row">
                      <div>{canary.label}</div>
                      <div className="cf-hint cf-mono">{canary.externalObjectIdMasked}</div>
                    </th>
                    {activeParticipants.map((participant) => {
                      const val = matrixMap.get(cellKey(participant.id, canary.id));
                      return (
                        <td key={participant.id} data-label={participant.displayLabel}>
                          <div className="cf-stack-sm" style={{ gap: "6px" }}>
                            <div
                              className="cf-matrix-toggle"
                              role="group"
                              aria-label={`${canary.label} for ${participant.displayLabel}`}
                            >
                              <button
                                type="button"
                                className="cf-matrix-btn cf-matrix-visible"
                                aria-pressed={val === true}
                                disabled={!isAdmin || isArchived || saving}
                                onClick={() => setCellValue(participant.id, canary.id, true)}
                              >
                                Visible
                              </button>
                              <button
                                type="button"
                                className="cf-matrix-btn cf-matrix-hidden"
                                aria-pressed={val === false}
                                disabled={!isAdmin || isArchived || saving}
                                onClick={() => setCellValue(participant.id, canary.id, false)}
                              >
                                Hidden
                              </button>
                            </div>
                            {val === undefined ? (
                              <span className="cf-field-error">
                                Unset — choose Visible or Hidden
                              </span>
                            ) : null}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {isAdmin && !isArchived ? (
            <div className="cf-row-between">
              <span className="cf-hint">
                Saving the matrix activates DRAFT campaigns so cycles can begin.
              </span>
              <button
                type="button"
                className="cf-btn cf-btn-primary"
                disabled={saving}
                onClick={() => void handleSaveMatrix()}
              >
                <Save size={15} aria-hidden="true" />
                <span>{saving ? "Saving matrix…" : "Save expected visibility matrix"}</span>
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
