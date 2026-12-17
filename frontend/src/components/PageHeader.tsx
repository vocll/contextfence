import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <header className="cf-page-header">
      <div>
        <h1 id="main-heading" tabIndex={-1}>
          {title}
        </h1>
        {subtitle ? <p className="cf-page-subtitle">{subtitle}</p> : null}
      </div>
      {actions ? <div className="cf-page-actions">{actions}</div> : null}
    </header>
  );
}
