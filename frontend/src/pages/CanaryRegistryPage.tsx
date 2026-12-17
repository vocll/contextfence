import { useCallback, useEffect, useId, useState, type FormEvent } from "react";
import { CheckCircle2, ExternalLink, FilePlus2, ShieldCheck, Trash2 } from "lucide-react";
import { api, normalizeApiError } from "../app/api";
import { useAppContext } from "../app/AppProvider";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { DataTable, type DataTableColumn } from "../components/DataTable";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { PageHeader } from "../components/PageHeader";
import { PageSkeleton } from "../components/Skeleton";
import {
  StatusBadge,
  checkpointDisplayLabel,
  checkpointToVariant,
} from "../components/StatusBadge";
import { describeCheckpointFreshness, formatTimestamp } from "../shared/format";
import type { ApiError, CampaignDetails, CanaryView } from "../types/api";

interface CanaryFormErrors {
  label?: string;
  provider?: string;
  externalObjectId?: string;
  sourceUrl?: string;
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function validateCanaryForm(input: {
  label: string;
  provider: string;
  externalObjectId: string;
  sourceUrl: string;
}): CanaryFormErrors {
  const errors: CanaryFormErrors = {};
  const label = input.label.trim();
  const provider = input.provider.trim();
  const externalObjectId = input.externalObjectId.trim();
  const sourceUrl = input.sourceUrl.trim();

  if (label.length === 0 || label.length > 160) {
    errors.label = "Canary label is required (1–160 characters).";
  }

  if (provider.length < 2 || provider.length > 80) {
    errors.provider = "Provider identifier must be 2–80 characters.";
  }

  if (externalObjectId.length === 0 || externalObjectId.length > 512) {
    errors.externalObjectId = "External object ID is required (1–512 characters).";
  }

  if (sourceUrl.length > 0 && !isSafeHttpUrl(sourceUrl)) {
    errors.sourceUrl = "Source URL must be a valid http:// or https:// link.";
  }

  return errors;
}

export function CanaryRegistryPage({
  campaignId,
  onNavigate,
}: {
  campaignId: string;
  onNavigate?: (path: string) => void;
}) {
  const { refreshBootstrap, pushToast } = useAppContext();
  const [details, setDetails] = useState<CampaignDetails | null>(null);
  const [canaries, setCanaries] = useState<CanaryView[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<ApiError | null>(null);

  const [label, setLabel] = useState("");
  const [provider, setProvider] = useState("google_drive");
  const [externalObjectId, setExternalObjectId] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [isPositiveControl, setIsPositiveControl] = useState(false);
  const [confirmIndexedNow, setConfirmIndexedNow] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<CanaryFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [pendingDeactivate, setPendingDeactivate] = useState<CanaryView | null>(null);
  const [deactivating, setDeactivating] = useState(false);

  const labelId = useId();
  const providerId = useId();
  const providerListId = useId();
  const externalIdInputId = useId();
  const sourceUrlId = useId();

  const loadRegistry = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [campaignDetails, list] = await Promise.all([
        api.getCampaignDetails({ campaignId }),
        api.listCanaries({ campaignId }),
      ]);
      setDetails(campaignDetails);
      setCanaries(list);
    } catch (error) {
      setLoadError(normalizeApiError(error));
    } finally {
      setLoading(false);
    }
  }, [campaignId]);

  useEffect(() => {
    void loadRegistry();
  }, [loadRegistry]);

  const handleRegisterCanary = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors = validateCanaryForm({ label, provider, externalObjectId, sourceUrl });
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitError(null);
    setSubmitting(true);

    try {
      const created = await api.registerCanary({
        campaignId,
        label: label.trim(),
        provider: provider.trim(),
        externalObjectId: externalObjectId.trim(),
        ...(sourceUrl.trim() ? { sourceUrl: sourceUrl.trim() } : {}),
        isPositiveControl,
        checkpointType: confirmIndexedNow ? "ADMIN_ATTESTED" : "UNKNOWN",
      });

      setLabel("");
      setExternalObjectId("");
      setSourceUrl("");
      setIsPositiveControl(false);
      await Promise.all([loadRegistry(), refreshBootstrap()]);
      pushToast({
        tone: "success",
        title: "Canary registered",
        detail: `${created.label} (${created.externalObjectIdMasked}) saved without document body content.`,
      });
    } catch (error) {
      setSubmitError(normalizeApiError(error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmCheckpoint = async (canary: CanaryView) => {
    setConfirmingId(canary.id);
    setSubmitError(null);
    try {
      await api.updateCanary({
        campaignId,
        canaryId: canary.id,
        confirmedAt: new Date().toISOString(),
      });
      await loadRegistry();
      pushToast({
        tone: "success",
        title: "Checkpoint attested",
        detail: `Recorded ADMIN_ATTESTED indexing checkpoint for "${canary.label}".`,
      });
    } catch (error) {
      setSubmitError(normalizeApiError(error).message);
    } finally {
      setConfirmingId(null);
    }
  };

  const handleTogglePositiveControl = async (canary: CanaryView) => {
    setConfirmingId(canary.id);
    setSubmitError(null);
    try {
      const updated = await api.updateCanary({
        campaignId,
        canaryId: canary.id,
        isPositiveControl: !canary.isPositiveControl,
        confirmedAt: canary.lastConfirmedIndexAt ?? new Date().toISOString(),
      });
      await Promise.all([loadRegistry(), refreshBootstrap()]);
      pushToast({
        tone: "info",
        title: updated.isPositiveControl
          ? "Marked as positive control"
          : "Removed positive-control role",
        detail: `"${updated.label}" checkpoint recorded as ${updated.checkpointType}.`,
      });
    } catch (error) {
      setSubmitError(normalizeApiError(error).message);
    } finally {
      setConfirmingId(null);
    }
  };

  const handleDeactivateCanary = async () => {
    if (!pendingDeactivate) return;
    setDeactivating(true);
    try {
      await api.deactivateCanary({
        campaignId,
        canaryId: pendingDeactivate.id,
      });
      setPendingDeactivate(null);
      await Promise.all([loadRegistry(), refreshBootstrap()]);
      pushToast({
        tone: "info",
        title: "Canary deactivated",
        detail: `"${pendingDeactivate.label}" excluded from future test runs.`,
      });
    } catch (error) {
      setSubmitError(normalizeApiError(error).message);
      setPendingDeactivate(null);
    } finally {
      setDeactivating(false);
    }
  };

  if (loading) {
    return (
      <section className="cf-stack">
        <PageHeader
          title="Canary Registry"
          subtitle="Loading registered canary identifiers and indexing checkpoints."
        />
        <PageSkeleton />
      </section>
    );
  }

  if (loadError) {
    return (
      <section className="cf-stack">
        <PageHeader title="Canary Registry" />
        <ErrorState
          title="Unable to load Canary Registry"
          message={loadError.message}
          code={loadError.code}
          onRetry={loadError.retryable ? () => void loadRegistry() : undefined}
        />
      </section>
    );
  }

  const isAdmin = details?.role === "ADMIN";
  const isArchived = details?.campaign.status === "ARCHIVED";

  const columns: DataTableColumn<CanaryView>[] = [
    {
      key: "label",
      header: "Canary label",
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600 }}>{row.label}</div>
          <div className="cf-hint">
            {row.isPositiveControl ? (
              <StatusBadge label="Positive control" variant="info" />
            ) : (
              <span>Restricted / policy document</span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "provider",
      header: "Provider & External ID",
      render: (row) => (
        <div>
          <span className="cf-mono">{row.provider}</span>
          <div className="cf-hint cf-mono">{row.externalObjectIdMasked}</div>
          {row.sourceUrl && isSafeHttpUrl(row.sourceUrl) ? (
            <a
              href={row.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="cf-link-inline"
              style={{ display: "inline-flex", alignItems: "center", gap: "4px", marginTop: "4px" }}
            >
              <span>Open source</span>
              <ExternalLink size={12} aria-hidden="true" />
            </a>
          ) : null}
        </div>
      ),
    },
    {
      key: "status",
      header: "State",
      render: (row) => (
        <StatusBadge
          label={row.active ? "Active" : "Inactive"}
          variant={row.active ? "success" : "neutral"}
        />
      ),
    },
    {
      key: "checkpoint",
      header: "Indexing checkpoint",
      render: (row) => {
        const freshness = describeCheckpointFreshness(row.checkpointType, row.lastConfirmedIndexAt);
        return (
          <div className="cf-stack-sm" style={{ gap: "4px" }}>
            <StatusBadge
              label={checkpointDisplayLabel(row.checkpointType)}
              variant={checkpointToVariant(row.checkpointType)}
              kind="checkpoint"
            />
            <span className="cf-hint">{formatTimestamp(row.lastConfirmedIndexAt)}</span>
            <span className={freshness.stale ? "cf-field-error" : "cf-hint"}>
              {freshness.label}
            </span>
            {row.checkpointActorAccountId ? (
              <span className="cf-hint cf-mono">Actor: {row.checkpointActorAccountId}</span>
            ) : null}
          </div>
        );
      },
    },
    ...(isAdmin && !isArchived
      ? [
          {
            key: "actions",
            header: "Actions",
            render: (row: CanaryView) =>
              row.active ? (
                <div className="cf-row">
                  <button
                    type="button"
                    className="cf-btn cf-btn-secondary cf-btn-sm"
                    disabled={confirmingId === row.id}
                    onClick={() => void handleConfirmCheckpoint(row)}
                  >
                    <CheckCircle2 size={14} aria-hidden="true" />
                    <span>{confirmingId === row.id ? "Confirming…" : "Confirm indexed"}</span>
                  </button>
                  <button
                    type="button"
                    className="cf-btn cf-btn-ghost cf-btn-sm"
                    disabled={confirmingId === row.id}
                    onClick={() => void handleTogglePositiveControl(row)}
                  >
                    <span>
                      {row.isPositiveControl ? "Unset positive control" : "Set positive control"}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="cf-btn cf-btn-ghost cf-btn-sm"
                    onClick={() => setPendingDeactivate(row)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    <span>Deactivate</span>
                  </button>
                </div>
              ) : (
                <span className="cf-hint">Deactivated</span>
              ),
          },
        ]
      : []),
  ];

  return (
    <section className="cf-stack">
      <PageHeader
        title="Canary Registry"
        subtitle="Register connected external documents and verify indexing checkpoints without storing document content."
        actions={
          onNavigate ? (
            <button
              type="button"
              className="cf-btn cf-btn-secondary"
              onClick={() => onNavigate(`/campaigns/${campaignId}`)}
            >
              Back to Campaign Setup
            </button>
          ) : undefined
        }
      />

      <div className="cf-banner cf-banner-info" role="note">
        <ShieldCheck size={18} aria-hidden="true" />
        <span>
          <strong>Metadata-only registry:</strong> Only masked external identifiers, safe source
          URLs, and checkpoint timestamps are stored. ContextFence never stores document bodies.
          Manual confirmations are strictly labeled <strong>Admin attested</strong>.
        </span>
      </div>

      {submitError ? (
        <div className="cf-banner cf-banner-error" role="alert">
          <span>{submitError}</span>
        </div>
      ) : null}

      <DataTable
        caption={`Registered canary documents${details ? ` — ${details.campaign.name}` : ""}`}
        columns={columns}
        rows={canaries}
        getRowKey={(row) => row.id}
        emptyState={
          <EmptyState
            title="No canary documents registered yet"
            description="Register at least one shared positive-control canary and restricted boundary documents below."
          />
        }
      />

      {isAdmin && !isArchived ? (
        <form className="cf-card cf-form" onSubmit={(e) => void handleRegisterCanary(e)} noValidate>
          <div>
            <h2>Register canary document</h2>
            <p className="cf-hint">
              Supply metadata from your single connected Teamwork Graph external source.
            </p>
          </div>

          <div className="cf-form-grid">
            <div className="cf-field">
              <label className="cf-label" htmlFor={labelId}>
                Canary label
              </label>
              <input
                id={labelId}
                className="cf-input"
                type="text"
                maxLength={160}
                disabled={submitting}
                value={label}
                placeholder="e.g. FY2027 Finance Budget Planning"
                aria-invalid={fieldErrors.label ? "true" : "false"}
                aria-describedby={fieldErrors.label ? `${labelId}-err` : undefined}
                onChange={(e) => setLabel(e.target.value)}
              />
              {fieldErrors.label ? (
                <span id={`${labelId}-err`} className="cf-field-error">
                  {fieldErrors.label}
                </span>
              ) : null}
            </div>

            <div className="cf-field">
              <label className="cf-label" htmlFor={providerId}>
                Connected provider
              </label>
              <input
                id={providerId}
                list={providerListId}
                className="cf-input cf-mono"
                type="text"
                maxLength={80}
                disabled={submitting}
                value={provider}
                aria-invalid={fieldErrors.provider ? "true" : "false"}
                aria-describedby={fieldErrors.provider ? `${providerId}-err` : undefined}
                onChange={(e) => setProvider(e.target.value)}
              />
              <datalist id={providerListId}>
                <option value="notion" />
                <option value="google_drive" />
                <option value="sharepoint" />
                <option value="confluence" />
              </datalist>
              {fieldErrors.provider ? (
                <span id={`${providerId}-err`} className="cf-field-error">
                  {fieldErrors.provider}
                </span>
              ) : null}
            </div>

            <div className="cf-field">
              <label className="cf-label" htmlFor={externalIdInputId}>
                Stable external object ID
              </label>
              <input
                id={externalIdInputId}
                className="cf-input cf-mono"
                type="text"
                maxLength={512}
                disabled={submitting}
                value={externalObjectId}
                placeholder="e.g. ari:cloud:graph::object/..."
                aria-invalid={fieldErrors.externalObjectId ? "true" : "false"}
                aria-describedby={
                  fieldErrors.externalObjectId ? `${externalIdInputId}-err` : undefined
                }
                onChange={(e) => setExternalObjectId(e.target.value)}
              />
              {fieldErrors.externalObjectId ? (
                <span id={`${externalIdInputId}-err`} className="cf-field-error">
                  {fieldErrors.externalObjectId}
                </span>
              ) : (
                <span className="cf-hint">Displayed in shortened form after registration.</span>
              )}
            </div>

            <div className="cf-field">
              <label className="cf-label" htmlFor={sourceUrlId}>
                Source link (optional, http/https only)
              </label>
              <input
                id={sourceUrlId}
                className="cf-input"
                type="url"
                maxLength={1024}
                disabled={submitting}
                value={sourceUrl}
                placeholder="https://example.atlassian.net/..."
                aria-invalid={fieldErrors.sourceUrl ? "true" : "false"}
                aria-describedby={fieldErrors.sourceUrl ? `${sourceUrlId}-err` : undefined}
                onChange={(e) => setSourceUrl(e.target.value)}
              />
              {fieldErrors.sourceUrl ? (
                <span id={`${sourceUrlId}-err`} className="cf-field-error">
                  {fieldErrors.sourceUrl}
                </span>
              ) : null}
            </div>
          </div>

          <div className="cf-stack-sm">
            <label className="cf-checkbox-row">
              <input
                type="checkbox"
                checked={isPositiveControl}
                disabled={submitting}
                onChange={(e) => setIsPositiveControl(e.target.checked)}
              />
              <span>
                Mark as shared positive-control canary (must be visible to every active participant)
              </span>
            </label>

            <label className="cf-checkbox-row">
              <input
                type="checkbox"
                checked={confirmIndexedNow}
                disabled={submitting}
                onChange={(e) => setConfirmIndexedNow(e.target.checked)}
              />
              <span>
                Record initial Admin Attested indexing checkpoint now (leave unchecked for Unknown
                status)
              </span>
            </label>
          </div>

          <div className="cf-row">
            <button type="submit" className="cf-btn cf-btn-primary" disabled={submitting}>
              <FilePlus2 size={15} aria-hidden="true" />
              <span>{submitting ? "Registering…" : "Register canary"}</span>
            </button>
          </div>
        </form>
      ) : null}

      <ConfirmDialog
        open={Boolean(pendingDeactivate)}
        title="Deactivate canary?"
        description={
          pendingDeactivate
            ? `Deactivating "${pendingDeactivate.label}" removes it from future visibility matrix checks and test runs.`
            : ""
        }
        confirmLabel="Deactivate canary"
        destructive
        busy={deactivating}
        onConfirm={() => void handleDeactivateCanary()}
        onCancel={() => setPendingDeactivate(null)}
      />
    </section>
  );
}
