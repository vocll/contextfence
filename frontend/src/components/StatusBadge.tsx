import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Info,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";

export type BadgeVariant = "success" | "warning" | "error" | "info" | "neutral";

interface StatusBadgeProps {
  label: string;
  variant?: BadgeVariant;
  kind?: "outcome" | "checkpoint" | "status" | "default";
}

function resolveIcon(variant: BadgeVariant, kind: StatusBadgeProps["kind"]) {
  if (kind === "checkpoint") {
    if (variant === "success") {
      return <ShieldCheck size={14} aria-hidden="true" />;
    }
    if (variant === "info") {
      return <Info size={14} aria-hidden="true" />;
    }
    return <ShieldAlert size={14} aria-hidden="true" />;
  }

  switch (variant) {
    case "success":
      return <CheckCircle2 size={14} aria-hidden="true" />;
    case "error":
      return <XCircle size={14} aria-hidden="true" />;
    case "warning":
      return <AlertTriangle size={14} aria-hidden="true" />;
    case "info":
      return <Info size={14} aria-hidden="true" />;
    default:
      return <HelpCircle size={14} aria-hidden="true" />;
  }
}

export function outcomeToVariant(outcome?: string): BadgeVariant {
  if (outcome === "PASS") return "success";
  if (outcome === "FAIL") return "error";
  if (outcome === "INCONCLUSIVE") return "warning";
  return "neutral";
}

export function checkpointToVariant(checkpointType: string): BadgeVariant {
  if (checkpointType === "SYSTEM_VERIFIED") return "success";
  if (checkpointType === "ADMIN_ATTESTED") return "info";
  return "warning";
}

export function checkpointDisplayLabel(checkpointType: string): string {
  if (checkpointType === "SYSTEM_VERIFIED") return "System verified";
  if (checkpointType === "ADMIN_ATTESTED") return "Admin attested";
  return "Unverified";
}

export function StatusBadge({ label, variant = "neutral", kind = "default" }: StatusBadgeProps) {
  return (
    <span className={`cf-badge cf-badge-${variant}`}>
      {resolveIcon(variant, kind)}
      <span>{label}</span>
    </span>
  );
}
