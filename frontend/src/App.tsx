import { useCallback, useEffect, useState } from "react";
import { AppProvider, useAppContext } from "./app/AppProvider";
import { getRouteTitle, parseRoute, type AppRoute } from "./app/routes";
import { AppErrorBoundary } from "./components/AppErrorBoundary";
import { AppShell } from "./components/AppShell";
import { ErrorState } from "./components/ErrorState";
import { PageSkeleton } from "./components/Skeleton";
import { CampaignSetupPage } from "./pages/CampaignSetupPage";
import { CanaryRegistryPage } from "./pages/CanaryRegistryPage";
import { OverviewPage } from "./pages/OverviewPage";
import { RegressionHistoryPage } from "./pages/RegressionHistoryPage";
import { RunAccessTestPage } from "./pages/RunAccessTestPage";

function readHashPath(): string {
  if (typeof window === "undefined") {
    return "/";
  }
  return window.location.hash.replace(/^#/, "") || "/";
}

function ContextFenceRouter() {
  const { bootStatus, bootError, campaigns, refreshBootstrap } = useAppContext();
  const [route, setRoute] = useState<AppRoute>(() => parseRoute(readHashPath()));
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | undefined>(undefined);

  const navigate = useCallback((path: string) => {
    const nextRoute = parseRoute(path);
    setRoute(nextRoute);
    if ("campaignId" in nextRoute) {
      setSelectedCampaignId(nextRoute.campaignId);
    }
    if (typeof window !== "undefined") {
      window.location.hash = `#${nextRoute.path}`;
      window.requestAnimationFrame(() => {
        document.getElementById("main-heading")?.focus({ preventScroll: true });
      });
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const nextRoute = parseRoute(readHashPath());
      setRoute(nextRoute);
      if ("campaignId" in nextRoute) {
        setSelectedCampaignId(nextRoute.campaignId);
      }
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    document.title = getRouteTitle(route);
  }, [route]);

  const activeCampaignId =
    "campaignId" in route ? route.campaignId : (selectedCampaignId ?? campaigns[0]?.id);

  const renderContent = () => {
    if (bootStatus === "loading") {
      return <PageSkeleton />;
    }

    if (bootStatus === "error" && bootError) {
      return (
        <ErrorState
          title="Unable to initialize ContextFence"
          message={bootError.message}
          code={bootError.code}
          onRetry={bootError.retryable ? () => void refreshBootstrap() : undefined}
        />
      );
    }

    switch (route.name) {
      case "overview":
        return (
          <OverviewPage
            activeCampaignId={activeCampaignId}
            onSelectCampaign={(id) => navigate(`/campaigns/${id}`)}
            onCreateCampaign={() => navigate("/campaigns/new")}
            onNavigate={navigate}
          />
        );
      case "campaign-new":
        return <CampaignSetupPage onNavigate={navigate} />;
      case "campaign-setup":
        return <CampaignSetupPage campaignId={route.campaignId} onNavigate={navigate} />;
      case "canaries":
        return <CanaryRegistryPage campaignId={route.campaignId} onNavigate={navigate} />;
      case "run-test":
        return <RunAccessTestPage campaignId={route.campaignId} onNavigate={navigate} />;
      case "history":
        return <RegressionHistoryPage campaignId={route.campaignId} onNavigate={navigate} />;
    }
  };

  return (
    <AppShell route={route} activeCampaignId={activeCampaignId} onNavigate={navigate}>
      <AppErrorBoundary onResetRoute={() => navigate("/")}>{renderContent()}</AppErrorBoundary>
    </AppShell>
  );
}

export default function App() {
  return (
    <AppProvider>
      <ContextFenceRouter />
    </AppProvider>
  );
}
