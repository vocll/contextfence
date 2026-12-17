import type { ReactNode } from "react";
import { FolderSearch } from "lucide-react";

interface EmptyStateProps {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ title, description, icon, action }: EmptyStateProps) {
  return (
    <div className="cf-state-box">
      <div className="cf-state-icon" aria-hidden="true">
        {icon ?? <FolderSearch size={22} />}
      </div>
      <h2>{title}</h2>
      <p className="cf-page-subtitle">{description}</p>
      {action ? <div>{action}</div> : null}
    </div>
  );
}
