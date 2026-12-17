import { useCallback, useEffect, useId, useState, type FormEvent } from "react";
import { Archive, ArrowRight, FileCheck2, PlayCircle, Save } from "lucide-react";
import { api, normalizeApiError } from "../app/api";
import { useAppContext } from "../app/AppProvider";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { PageHeader } from "../components/PageHeader";
import { ParticipantPanel } from "../components/ParticipantPanel";
import { PageSkeleton } from "../components/Skeleton";
import {
  StatusBadge,
  checkpointDisplayLabel,
  checkpointToVariant,
} from "../components/StatusBadge";
import { VisibilityMatrixPanel } from "../components/VisibilityMatrixPanel";
import { campaignStatusVariant, formatTimestamp } from "../shared/format";
import type { ApiError, CampaignDetails } from "../types/api";

const MVP_CONNECTOR_ID = "teamwork_graph_external_source";

function validateCampaignName(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return "Campaign name is required.";
  }
  if (trimmed.length < 2) {
    return "Campaign name must be at least 2 characters.";
  }
  if (trimmed.length > 160) {
    return "Campaign name must not exceed 160 characters.";
  }
  return null;
}

export function CampaignSetupPage({
  campaignId,
  onNavigate,
}: {
  campaignId?: string;
  onNavigate: (path: string) => void;
}) {
  const { refreshBootstrap, pushToast } = useAppContext();
  const [details, setDetails] = useState<CampaignDetails | null>(null);
  const [loading, setLoading] = useState(Boolean(campaignId));
  const [loadError, setLoadError] = useState<ApiError | null>(null);

  const [nameInput, setNameInput] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);

  const nameFieldId = useId();
  const nameErrorId = useId();
  const providerFieldId = useId();

  const loadCampaign = useCallback(async (id: string) => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await api.getCampaignDetails({ campaignId: id });
      setDetails(response);
      setNameInput(response.campaign.name);
      setNameError(null);
      setSubmitError(null);
    } catch (error) {
      setDetails(null);
      setLoadError(normalizeApiError(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (campaignId) {
      void loadCampaign(campaignId);
    } else {
      setDetails(null);
      setNameInput("");
      setNameError(null);
      setSubmitError(null);
      setLoading(false);
      setLoadError(null);
    }
  }, [campaignId, loadCampaign]);

  const handleSaveCampaign = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationMessage = validateCampaignName(nameInput);
    if (validationMessage) {
      setNameError(validationMessage);
      return;
    }

    setNameError(null);
    setSubmitError(null);
    setSaving(true);

    try {
      const trimmedName = nameInput.trim();
      if (!campaignId) {
        const created = await api.createCampaign({ name: trimmedName });
        await refreshBootstrap();
        pushToast({
          tone: "success",
          title: "Campaign created",
          detail: `"${created.name}" is ready for participants, canaries, and matrix rules.`,
        });
        onNavigate(`/campaigns/${created.id}`);
        return;
      }

      const updated = await api.updateCampaign({
        campaignId,
        name: trimmedName,
      });
      await Promise.all([refreshBootstrap(), loadCampaign(campaignId)]);
      pushToast({
        tone: "success",
        title: "Campaign updated",
        detail: `Saved campaign name "${updated.name}".`,
      });
    } catch (error) {
      const safe = normalizeApiError(error);
      setSubmitError(safe.message);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmArchive = async () => {
    if (!campaignId) return;
    setArchiving(true);
    try {
      await api.archiveCampaign({ campaignId });
      setArchiveOpen(false);
      await Promise.all([refreshBootstrap(), loadCampaign(campaignId)]);
      pushToast({
        tone: "info",
        title: "Campaign archived",
        detail: "Existing historical cycles remain preserved for audit inspection.",
      });
    } catch (error) {
      const safe = normalizeApiError(error);
      setSubmitError(safe.message);
      setArchiveOpen(false);
    } finally {
      setArchiving(false);
    }
  };

  if (loading) {
    return (
      <section className="cf-stack">
        <PageHeader
          title="Campaign Setup"
          subtitle="Loading campaign metadata, participants, canaries, and matrix configuration."
        />
        <PageSkeleton />
      </section>
    );
  }

  if (loadError) {
    return (
      <section className="cf-stack">
        <PageHeader title="Campaign Setup" />
        <ErrorState
          title="Unable to load campaign setup"
          message={loadError.message}
          code={loadError.code}
          onRetry={
            loadError.retryable && campaignId ? () => void loadCampaign(campaignId) : undefined
          }
        />
      </section>
    );
  }

  const isAdmin = !campaignId || details?.role === "ADMIN";
  const isArchived = details?.campaign.status === "ARCHIVED";

  return (
    <section className="cf-stack">
      <PageHeader
        title={campaignId ? "Campaign Setup" : "Create Campaign"}
        subtitle="Configure real Atlassian participants, active canary documents, and the explicit expected visibility matrix."
        actions={
          campaignId && details ? (
            <div className="cf-row">
              <button
                type="button"
                className="cf-btn cf-btn-secondary"
                onClick={() => onNavigate(`/campaigns/${campaignId}/canaries`)}
              >
                <FileCheck2 size={15} aria-hidden="true" />
                <span>Canary Registry</span>
              </button>
              <button
                type="button"
                className="cf-btn cf-btn-primary"
                onClick={() => onNavigate(`/campaigns/${campaignId}/run`)}
              >
                <PlayCircle size={15} aria-hidden="true" />
                <span>Run My Access Test</span>
              </button>
            </div>
          ) : undefined
        }
      />

      {details && !isAdmin ? (
        <div className="cf-banner cf-banner-info" role="status">
          <span>
            You are viewing this campaign as an assigned participant. Only campaign administrators
            can edit campaign configuration or matrix rules.
          </span>
        </div>
      ) : null}

      <div className="cf-card">
        <div className="cf-card-header">
          <div>
            <h2>{campaignId ? "Campaign details" : "New campaign details"}</h2>
            {details ? (
              <p className="cf-hint">Last updated {formatTimestamp(details.campaign.updatedAt)}</p>
            ) : (
              <p className="cf-hint">
                Campaigns start in DRAFT status and activate once the explicit visibility matrix is
                saved.
              </p>
            )}
          </div>
          {details ? (
            <StatusBadge
              label={details.campaign.status}
              variant={campaignStatusVariant(details.campaign.status)}
              kind="status"
            />
          ) : null}
        </div>

        {submitError ? (
          <div className="cf-banner cf-banner-error" role="alert" style={{ marginBottom: "16px" }}>
            <span>{submitError}</span>
          </div>
        ) : null}

        <form className="cf-form" onSubmit={(e) => void handleSaveCampaign(e)} noValidate>
          <div className="cf-form-grid">
            <div className="cf-field">
              <label className="cf-label" htmlFor={nameFieldId}>
                Campaign name
              </label>
              <input
                id={nameFieldId}
                className="cf-input"
                type="text"
                maxLength={160}
                value={nameInput}
                disabled={!isAdmin || isArchived || saving}
                aria-invalid={nameError ? "true" : "false"}
                aria-describedby={nameError ? nameErrorId : undefined}
                placeholder="e.g. Finance vs Engineering Visibility Boundary"
                onChange={(e) => {
                  setNameInput(e.target.value);
                  if (nameError) {
                    setNameError(validateCampaignName(e.target.value));
                  }
                }}
              />
              {nameError ? (
                <span id={nameErrorId} className="cf-field-error">
                  {nameError}
                </span>
              ) : (
                <span className="cf-hint">2–160 characters. Whitespace is trimmed on save.</span>
              )}
            </div>

            <div className="cf-field">
              <label className="cf-label" htmlFor={providerFieldId}>
                Connected source / provider (MVP)
              </label>
              <select
                id={providerFieldId}
                className="cf-select"
                value={MVP_CONNECTOR_ID}
                disabled
                aria-describedby="mvp-connector-hint"
              >
                <option value={MVP_CONNECTOR_ID}>
                  Atlassian Teamwork Graph — Single Connected External Source
                </option>
              </select>
              <span id="mvp-connector-hint" className="cf-hint">
                MVP scope enforces one configured Teamwork Graph external knowledge connector per
                campaign.
              </span>
            </div>
          </div>

          {isAdmin && !isArchived ? (
            <div className="cf-row-between">
              <button type="submit" className="cf-btn cf-btn-primary" disabled={saving}>
                <Save size={15} aria-hidden="true" />
                <span>
                  {saving ? "Saving…" : campaignId ? "Save campaign changes" : "Create campaign"}
                </span>
              </button>

              {campaignId && details ? (
                <button
                  type="button"
                  className="cf-btn cf-btn-secondary"
                  disabled={archiving}
                  onClick={() => setArchiveOpen(true)}
                >
                  <Archive size={15} aria-hidden="true" />
                  <span>Archive campaign</span>
                </button>
              ) : null}
            </div>
          ) : null}
        </form>
      </div>

      {campaignId && details ? (
        <>
          <ParticipantPanel
            campaignId={campaignId}
            participants={details.participants}
            isAdmin={isAdmin}
            isArchived={isArchived}
            onChanged={() => loadCampaign(campaignId)}
          />

          <div className="cf-card">
            <div className="cf-card-header">
              <div>
                <h2>Active canary documents</h2>
                <p className="cf-hint">
                  {details.canaries.filter((c) => c.active).length} active canary document(s)
                  registered without storing document body text.
                </p>
              </div>
              <button
                type="button"
                className="cf-btn cf-btn-secondary cf-btn-sm"
                onClick={() => onNavigate(`/campaigns/${campaignId}/canaries`)}
              >
                <span>Manage canaries</span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>

            {details.canaries.length === 0 ? (
              <EmptyState
                title="No canary documents registered yet"
                description="Register connected external documents (such as a shared positive-control handbook and restricted Finance/Engineering canaries) in Canary Registry."
                action={
                  <button
                    type="button"
                    className="cf-btn cf-btn-primary"
                    onClick={() => onNavigate(`/campaigns/${campaignId}/canaries`)}
                  >
                    Register canaries
                  </button>
                }
              />
            ) : (
              <div className="cf-grid-3">
                {details.canaries.map((canary) => (
                  <div key={canary.id} className="cf-card-muted cf-stack-sm">
                    <div className="cf-row-between">
                      <strong>{canary.label}</strong>
                      <StatusBadge
                        label={canary.active ? "Active" : "Inactive"}
                        variant={canary.active ? "success" : "neutral"}
                      />
                    </div>
                    <span className="cf-hint cf-mono">
                      {canary.provider} · {canary.externalObjectIdMasked}
                    </span>
                    <div className="cf-row">
                      {canary.isPositiveControl ? (
                        <StatusBadge label="Positive control" variant="info" />
                      ) : null}
                      <StatusBadge
                        label={checkpointDisplayLabel(canary.checkpointType)}
                        variant={checkpointToVariant(canary.checkpointType)}
                        kind="checkpoint"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <VisibilityMatrixPanel
            campaignId={campaignId}
            participants={details.participants}
            canaries={details.canaries}
            isAdmin={isAdmin}
            isArchived={isArchived}
            onNavigate={onNavigate}
            onSaved={() => loadCampaign(campaignId)}
          />
        </>
      ) : null}

      <ConfirmDialog
        open={archiveOpen}
        title="Archive campaign?"
        description="Archiving stops new test cycles while preserving all historical runs, regression diffs, and audit records."
        confirmLabel="Archive campaign"
        destructive
        busy={archiving}
        onConfirm={() => void handleConfirmArchive()}
        onCancel={() => setArchiveOpen(false)}
      />
    </section>
  );
}
