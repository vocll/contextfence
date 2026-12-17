import { AlertCircle, RefreshCw } from "lucide-react";
import { describeErrorNextAction } from "../shared/format";

interface ErrorStateProps {
  title?: string;
  message: string;
  code?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = "Unable to load data safely",
  message,
  code,
  onRetry,
}: ErrorStateProps) {
  const nextAction = describeErrorNextAction(code);

  return (
    <div className="cf-state-box cf-state-error" role="alert">
      <div className="cf-state-icon" aria-hidden="true">
        <AlertCircle size={22} />
      </div>
      <h2>{title}</h2>
      <p className="cf-page-subtitle">{message}</p>
      {code ? <span className="cf-badge cf-badge-neutral cf-mono">{code}</span> : null}
      {nextAction ? (
        <p className="cf-hint" style={{ maxWidth: "60ch" }}>
          <strong>Next action:</strong> {nextAction}
        </p>
      ) : null}
      {onRetry ? (
        <button type="button" className="cf-btn cf-btn-secondary" onClick={onRetry}>
          <RefreshCw size={15} aria-hidden="true" />
          <span>Retry</span>
        </button>
      ) : null}
    </div>
  );
}
