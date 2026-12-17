import { useId, useState, type FormEvent } from "react";
import { ShieldAlert, UserMinus, UserPlus } from "lucide-react";
import { api, normalizeApiError } from "../app/api";
import { useAppContext } from "../app/AppProvider";
import type { ParticipantView } from "../types/api";
import { ConfirmDialog } from "./ConfirmDialog";
import { DataTable, type DataTableColumn } from "./DataTable";
import { EmptyState } from "./EmptyState";
import { StatusBadge } from "./StatusBadge";

interface ParticipantFormErrors {
  accountId?: string;
  displayLabel?: string;
  roleLabel?: string;
}

function validateParticipantFields(input: {
  accountId: string;
  displayLabel: string;
  roleLabel: string;
}): ParticipantFormErrors {
  const errors: ParticipantFormErrors = {};
  const accountId = input.accountId.trim();
  const displayLabel = input.displayLabel.trim();
  const roleLabel = input.roleLabel.trim();

  if (accountId.length < 4 || accountId.length > 255) {
    errors.accountId = "Atlassian Account ID must be between 4 and 255 characters.";
  } else if (/\s/.test(accountId)) {
    errors.accountId = "Atlassian Account ID must not contain whitespace.";
  }

  if (displayLabel.length === 0 || displayLabel.length > 160) {
    errors.displayLabel = "Display label is required (1–160 characters).";
  }

  if (roleLabel.length === 0 || roleLabel.length > 80) {
    errors.roleLabel = "Role label is required (1–80 characters).";
  }

  return errors;
}

export function ParticipantPanel({
  campaignId,
  participants,
  isAdmin,
  isArchived,
  onChanged,
}: {
  campaignId: string;
  participants: readonly ParticipantView[];
  isAdmin: boolean;
  isArchived: boolean;
  onChanged: () => void | Promise<void>;
}) {
  const { currentUser, pushToast } = useAppContext();
  const [accountId, setAccountId] = useState("");
  const [displayLabel, setDisplayLabel] = useState("");
  const [roleLabel, setRoleLabel] = useState("");
  const [fieldErrors, setFieldErrors] = useState<ParticipantFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [pendingDeactivate, setPendingDeactivate] = useState<ParticipantView | null>(null);
  const [deactivating, setDeactivating] = useState(false);

  const accountFieldId = useId();
  const displayFieldId = useId();
  const roleFieldId = useId();

  const handleAddParticipant = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors = validateParticipantFields({ accountId, displayLabel, roleLabel });
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitError(null);
    setSubmitting(true);

    try {
      const added = await api.addParticipant({
        campaignId,
        accountId: accountId.trim(),
        displayLabel: displayLabel.trim(),
        roleLabel: roleLabel.trim(),
      });
      setAccountId("");
      setDisplayLabel("");
      setRoleLabel("");
      await onChanged();
      pushToast({
        tone: "success",
        title: "Participant assigned",
        detail: `${added.displayLabel} (${added.roleLabel}) can now execute their own access test.`,
      });
    } catch (error) {
      setSubmitError(normalizeApiError(error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeactivate = async () => {
    if (!pendingDeactivate) return;
    setDeactivating(true);
    try {
      await api.deactivateParticipant({
        campaignId,
        participantId: pendingDeactivate.id,
      });
      setPendingDeactivate(null);
      await onChanged();
      pushToast({
        tone: "info",
        title: "Participant deactivated",
        detail: `${pendingDeactivate.displayLabel} is no longer required for active cycles.`,
      });
    } catch (error) {
      setSubmitError(normalizeApiError(error).message);
      setPendingDeactivate(null);
    } finally {
      setDeactivating(false);
    }
  };

  const columns: DataTableColumn<ParticipantView>[] = [
    {
      key: "displayLabel",
      header: "Participant",
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600 }}>{row.displayLabel}</div>
          <div className="cf-hint cf-mono">Participant ID: {row.id}</div>
        </div>
      ),
    },
    {
      key: "roleLabel",
      header: "Policy role",
      render: (row) => row.roleLabel,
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
      key: "cycleRun",
      header: "Latest cycle",
      render: (row) =>
        row.hasRunInActiveCycle ? (
          <StatusBadge label="Executed in latest cycle" variant="info" />
        ) : (
          <StatusBadge label="Not run in latest cycle" variant="neutral" />
        ),
    },
    ...(isAdmin && !isArchived
      ? [
          {
            key: "actions",
            header: "Action",
            render: (row: ParticipantView) =>
              row.active ? (
                <button
                  type="button"
                  className="cf-btn cf-btn-ghost cf-btn-sm"
                  onClick={() => setPendingDeactivate(row)}
                >
                  <UserMinus size={14} aria-hidden="true" />
                  <span>Deactivate</span>
                </button>
              ) : (
                <span className="cf-hint">Deactivated</span>
              ),
          },
        ]
      : []),
  ];

  return (
    <div className="cf-card cf-stack">
      <div className="cf-card-header">
        <div>
          <h2>Real Atlassian participants</h2>
          <p className="cf-hint">
            Assign real user accounts who will sign in individually to test visibility under their
            own session.
          </p>
        </div>
        {currentUser ? (
          <span className="cf-badge cf-badge-neutral cf-mono">
            Signed-in session: {currentUser.accountId}
          </span>
        ) : null}
      </div>

      <div className="cf-banner cf-banner-info" role="note">
        <ShieldAlert size={18} aria-hidden="true" />
        <span>
          <strong>No identity impersonation:</strong> ContextFence binds test runs exclusively to
          the signed-in Atlassian account from Forge runtime context. Assigning another user grants
          them permission to run their own session.
        </span>
      </div>

      <DataTable
        caption="Assigned campaign participants"
        columns={columns}
        rows={participants}
        getRowKey={(row) => row.id}
        emptyState={
          <EmptyState
            title="No participants assigned yet"
            description="Add real Atlassian account IDs for each cohort you want to verify (for example Finance and Engineering)."
          />
        }
      />

      {isAdmin && !isArchived ? (
        <form
          className="cf-form cf-card-muted"
          onSubmit={(e) => void handleAddParticipant(e)}
          noValidate
        >
          <div className="cf-row-between">
            <h3 style={{ fontSize: "1rem" }}>Assign real participant</h3>
            {currentUser ? (
              <button
                type="button"
                className="cf-btn cf-btn-ghost cf-btn-sm"
                onClick={() => {
                  setAccountId(currentUser.accountId);
                  setFieldErrors((prev) => ({ ...prev, accountId: undefined }));
                }}
              >
                Use my signed-in accountId
              </button>
            ) : null}
          </div>

          {submitError ? (
            <div className="cf-banner cf-banner-error" role="alert">
              <span>{submitError}</span>
            </div>
          ) : null}

          <div className="cf-grid-3">
            <div className="cf-field">
              <label className="cf-label" htmlFor={accountFieldId}>
                Atlassian Account ID
              </label>
              <input
                id={accountFieldId}
                className="cf-input cf-mono"
                type="text"
                maxLength={255}
                disabled={submitting}
                value={accountId}
                placeholder="e.g. 712020:abcd-1234"
                aria-invalid={fieldErrors.accountId ? "true" : "false"}
                aria-describedby={fieldErrors.accountId ? `${accountFieldId}-err` : undefined}
                onChange={(e) => setAccountId(e.target.value)}
              />
              {fieldErrors.accountId ? (
                <span id={`${accountFieldId}-err`} className="cf-field-error">
                  {fieldErrors.accountId}
                </span>
              ) : (
                <span className="cf-hint">Exact Forge/Atlassian accountId string.</span>
              )}
            </div>

            <div className="cf-field">
              <label className="cf-label" htmlFor={displayFieldId}>
                Display label
              </label>
              <input
                id={displayFieldId}
                className="cf-input"
                type="text"
                maxLength={160}
                disabled={submitting}
                value={displayLabel}
                placeholder="e.g. Finance Reviewer"
                aria-invalid={fieldErrors.displayLabel ? "true" : "false"}
                aria-describedby={fieldErrors.displayLabel ? `${displayFieldId}-err` : undefined}
                onChange={(e) => setDisplayLabel(e.target.value)}
              />
              {fieldErrors.displayLabel ? (
                <span id={`${displayFieldId}-err`} className="cf-field-error">
                  {fieldErrors.displayLabel}
                </span>
              ) : null}
            </div>

            <div className="cf-field">
              <label className="cf-label" htmlFor={roleFieldId}>
                Role label
              </label>
              <input
                id={roleFieldId}
                className="cf-input"
                type="text"
                maxLength={80}
                disabled={submitting}
                value={roleLabel}
                placeholder="e.g. Finance"
                aria-invalid={fieldErrors.roleLabel ? "true" : "false"}
                aria-describedby={fieldErrors.roleLabel ? `${roleFieldId}-err` : undefined}
                onChange={(e) => setRoleLabel(e.target.value)}
              />
              {fieldErrors.roleLabel ? (
                <span id={`${roleFieldId}-err`} className="cf-field-error">
                  {fieldErrors.roleLabel}
                </span>
              ) : null}
            </div>
          </div>

          <div className="cf-row">
            <button type="submit" className="cf-btn cf-btn-secondary" disabled={submitting}>
              <UserPlus size={15} aria-hidden="true" />
              <span>{submitting ? "Assigning…" : "Assign participant"}</span>
            </button>
          </div>
        </form>
      ) : null}

      <ConfirmDialog
        open={Boolean(pendingDeactivate)}
        title="Deactivate participant?"
        description={
          pendingDeactivate
            ? `Deactivating ${pendingDeactivate.displayLabel} removes them from future cycle completion requirements while keeping past run history intact.`
            : ""
        }
        confirmLabel="Deactivate participant"
        destructive
        busy={deactivating}
        onConfirm={() => void handleDeactivate()}
        onCancel={() => setPendingDeactivate(null)}
      />
    </div>
  );
}
