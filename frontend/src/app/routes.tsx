export type AppRoute =
  | { name: "overview"; path: "/" }
  | { name: "campaign-new"; path: "/campaigns/new" }
  | { name: "campaign-setup"; path: string; campaignId: string }
  | { name: "canaries"; path: string; campaignId: string }
  | { name: "run-test"; path: string; campaignId: string }
  | { name: "history"; path: string; campaignId: string };

export function parseRoute(rawPath: string): AppRoute {
  const cleaned = rawPath.replace(/^#/, "").trim() || "/";
  if (cleaned === "/") {
    return { name: "overview", path: "/" };
  }
  if (cleaned === "/campaigns/new") {
    return { name: "campaign-new", path: "/campaigns/new" };
  }

  const parts = cleaned.split("/").filter(Boolean);
  if (parts[0] === "campaigns" && parts[1]) {
    const campaignId = decodeURIComponent(parts[1]);
    if (parts.length === 2) {
      return { name: "campaign-setup", path: `/campaigns/${campaignId}`, campaignId };
    }
    if (parts[2] === "canaries") {
      return { name: "canaries", path: `/campaigns/${campaignId}/canaries`, campaignId };
    }
    if (parts[2] === "run") {
      return { name: "run-test", path: `/campaigns/${campaignId}/run`, campaignId };
    }
    if (parts[2] === "history") {
      return { name: "history", path: `/campaigns/${campaignId}/history`, campaignId };
    }
  }

  return { name: "overview", path: "/" };
}

export function getRouteTitle(route: AppRoute): string {
  switch (route.name) {
    case "overview":
      return "Overview | ContextFence";
    case "campaign-new":
      return "New Campaign | ContextFence";
    case "campaign-setup":
      return "Campaign Setup | ContextFence";
    case "canaries":
      return "Canary Registry | ContextFence";
    case "run-test":
      return "Run My Access Test | ContextFence";
    case "history":
      return "Regression History | ContextFence";
  }
}
