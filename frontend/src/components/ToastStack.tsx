import { X } from "lucide-react";

export interface ToastMessage {
  id: string;
  tone: "success" | "error" | "info";
  title: string;
  detail?: string;
}

interface ToastStackProps {
  toasts: readonly ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  return (
    <div role="region" aria-label="Notifications" className="cf-toast-region">
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {toasts.length > 0 ? toasts[toasts.length - 1]?.title : ""}
      </div>
      {toasts.map((toast) => (
        <div key={toast.id} className={`cf-toast cf-toast-${toast.tone}`}>
          <div>
            <strong style={{ display: "block", fontSize: "0.875rem" }}>{toast.title}</strong>
            {toast.detail ? (
              <span style={{ fontSize: "0.8125rem", color: "var(--color-text-secondary)" }}>
                {toast.detail}
              </span>
            ) : null}
          </div>
          <button
            type="button"
            className="cf-btn cf-btn-ghost cf-btn-sm"
            aria-label={`Dismiss notification: ${toast.title}`}
            onClick={() => onDismiss(toast.id)}
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
