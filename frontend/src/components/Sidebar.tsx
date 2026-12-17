import { FileCheck2, History, LayoutDashboard, PlayCircle, Settings2, Shield } from "lucide-react";
import type { CurrentUserView } from "../types/api";
import type { AppRoute } from "../app/routes";

interface SidebarProps {
  route: AppRoute;
  activeCampaignId?: string;
  currentUser: CurrentUserView | null;
  onNavigate: (path: string) => void;
  navLabel?: string;
}

export function Sidebar({
  route,
  activeCampaignId,
  currentUser,
  onNavigate,
  navLabel = "Primary",
}: SidebarProps) {
  const campaignId = "campaignId" in route ? route.campaignId : activeCampaignId;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        justifyContent: "space-between",
      }}
    >
      <div>
        <div className="cf-brand">
          <div className="cf-brand-mark" aria-hidden="true">
            <Shield size={20} />
          </div>
          <div className="cf-brand-text">
            <span className="cf-brand-name">ContextFence</span>
            <span className="cf-brand-sub">Visibility governance</span>
          </div>
        </div>

        <nav aria-label={navLabel}>
          <ul className="cf-nav-list">
            <li>
              <button
                type="button"
                className="cf-nav-item"
                title="Overview"
                aria-current={route.name === "overview" ? "page" : undefined}
                onClick={() => onNavigate("/")}
              >
                <LayoutDashboard size={18} aria-hidden="true" />
                <span className="cf-nav-label">Overview</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                className="cf-nav-item"
                title={campaignId ? "Campaign Setup" : "New Campaign"}
                aria-current={
                  route.name === "campaign-new" || route.name === "campaign-setup"
                    ? "page"
                    : undefined
                }
                onClick={() =>
                  onNavigate(campaignId ? `/campaigns/${campaignId}` : "/campaigns/new")
                }
              >
                <Settings2 size={18} aria-hidden="true" />
                <span className="cf-nav-label">
                  {campaignId ? "Campaign Setup" : "New Campaign"}
                </span>
              </button>
            </li>
          </ul>

          <div className="cf-nav-section-label">Active Campaign</div>
          <ul className="cf-nav-list">
            <li>
              <button
                type="button"
                className="cf-nav-item"
                title="Canary Registry"
                disabled={!campaignId}
                aria-current={route.name === "canaries" ? "page" : undefined}
                onClick={() => campaignId && onNavigate(`/campaigns/${campaignId}/canaries`)}
              >
                <FileCheck2 size={18} aria-hidden="true" />
                <span className="cf-nav-label">Canary Registry</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                className="cf-nav-item"
                title="Run My Access Test"
                disabled={!campaignId}
                aria-current={route.name === "run-test" ? "page" : undefined}
                onClick={() => campaignId && onNavigate(`/campaigns/${campaignId}/run`)}
              >
                <PlayCircle size={18} aria-hidden="true" />
                <span className="cf-nav-label">Run My Access Test</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                className="cf-nav-item"
                title="Regression History"
                disabled={!campaignId}
                aria-current={route.name === "history" ? "page" : undefined}
                onClick={() => campaignId && onNavigate(`/campaigns/${campaignId}/history`)}
              >
                <History size={18} aria-hidden="true" />
                <span className="cf-nav-label">Regression History</span>
              </button>
            </li>
          </ul>
        </nav>
      </div>

      <div className="cf-sidebar-footer">
        <div className="cf-identity-chip">
          <span>Signed-in Atlassian account</span>
          <span className="cf-identity-id" title={currentUser?.accountId}>
            {currentUser?.accountId ?? "Unverified"}
          </span>
        </div>
      </div>
    </div>
  );
}
