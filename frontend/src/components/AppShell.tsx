import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { useAppContext } from "../app/AppProvider";
import type { AppRoute } from "../app/routes";
import { campaignStatusVariant } from "../shared/format";
import { Sidebar } from "./Sidebar";
import { StatusBadge } from "./StatusBadge";

interface AppShellProps {
  route: AppRoute;
  activeCampaignId?: string;
  onNavigate: (path: string) => void;
  children: ReactNode;
}

export function AppShell({ route, activeCampaignId, onNavigate, children }: AppShellProps) {
  const { currentUser, health, campaigns } = useAppContext();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerRef = useRef<HTMLDialogElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const drawerId = useId();

  const selectedCampaign = campaigns.find(
    (c) => c.id === ("campaignId" in route ? route.campaignId : activeCampaignId),
  );

  useEffect(() => {
    const dialog = drawerRef.current;
    if (!dialog) {
      return;
    }
    if (drawerOpen) {
      if (!dialog.open) {
        if (typeof dialog.showModal === "function") {
          dialog.showModal();
        } else {
          dialog.setAttribute("open", "");
        }
      }
    } else if (dialog.open) {
      if (typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    }
  }, [drawerOpen]);

  useEffect(() => {
    const dialog = drawerRef.current;
    if (!dialog) {
      return;
    }
    const handleClose = () => {
      setDrawerOpen(false);
    };
    const handleCancel = () => {
      setDrawerOpen(false);
      requestAnimationFrame(() => menuBtnRef.current?.focus());
    };
    dialog.addEventListener("close", handleClose);
    dialog.addEventListener("cancel", handleCancel);
    return () => {
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("cancel", handleCancel);
    };
  }, []);

  const closeDrawerRestoreFocus = () => {
    setDrawerOpen(false);
    requestAnimationFrame(() => menuBtnRef.current?.focus());
  };

  const handleMobileNavigate = (path: string) => {
    setDrawerOpen(false);
    onNavigate(path);
  };

  return (
    <div className="cf-shell">
      <a href="#main-heading" className="cf-skip-link visually-hidden">
        Skip to main content
      </a>

      <aside className="cf-sidebar" aria-label="Workspace navigation">
        <Sidebar
          route={route}
          activeCampaignId={activeCampaignId}
          currentUser={currentUser}
          onNavigate={onNavigate}
          navLabel="Primary"
        />
      </aside>

      <dialog
        ref={drawerRef}
        id={drawerId}
        className="cf-drawer-dialog"
        aria-label="Mobile navigation"
        onClick={(event) => {
          if (event.target === drawerRef.current) {
            closeDrawerRestoreFocus();
          }
        }}
      >
        {drawerOpen ? (
          <div
            style={{ padding: "16px", height: "100%", display: "flex", flexDirection: "column" }}
          >
            <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "8px" }}>
              <button
                type="button"
                className="cf-btn cf-btn-ghost cf-btn-sm"
                aria-label="Close navigation menu"
                autoFocus
                onClick={closeDrawerRestoreFocus}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <Sidebar
              route={route}
              activeCampaignId={activeCampaignId}
              currentUser={currentUser}
              onNavigate={handleMobileNavigate}
              navLabel="Mobile"
            />
          </div>
        ) : null}
      </dialog>

      <div className="cf-main-column">
        <header className="cf-topbar">
          <div className="cf-topbar-left">
            <button
              ref={menuBtnRef}
              type="button"
              className="cf-btn cf-btn-secondary cf-btn-sm cf-mobile-menu-btn"
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              aria-controls={drawerId}
              onClick={() => setDrawerOpen(true)}
            >
              <Menu size={18} aria-hidden="true" />
            </button>
            <div className="cf-topbar-context">
              <span>{selectedCampaign ? selectedCampaign.name : "All Campaigns"}</span>
              {selectedCampaign ? (
                <StatusBadge
                  label={selectedCampaign.status}
                  variant={campaignStatusVariant(selectedCampaign.status)}
                  kind="status"
                />
              ) : null}
            </div>
          </div>

          <div className="cf-page-actions">
            {health ? (
              <StatusBadge label="Forge SQL ready" variant="success" kind="status" />
            ) : null}
          </div>
        </header>

        <main id="main-content" className="cf-content">
          {children}
        </main>
      </div>
    </div>
  );
}
