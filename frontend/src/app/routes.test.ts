import { describe, expect, it } from "vitest";
import { getRouteTitle, parseRoute } from "./routes";

describe("Frontend routes", () => {
  it("parses all Stage 4.1 routes accurately and falls back safely to overview", () => {
    expect(parseRoute("/")).toEqual({ name: "overview", path: "/" });
    expect(parseRoute("#/campaigns/new")).toEqual({
      name: "campaign-new",
      path: "/campaigns/new",
    });
    expect(parseRoute("/campaigns/plan-1")).toEqual({
      name: "campaign-setup",
      path: "/campaigns/plan-1",
      campaignId: "plan-1",
    });
    expect(parseRoute("/campaigns/plan-1/canaries")).toEqual({
      name: "canaries",
      path: "/campaigns/plan-1/canaries",
      campaignId: "plan-1",
    });
    expect(parseRoute("/campaigns/plan-1/run")).toEqual({
      name: "run-test",
      path: "/campaigns/plan-1/run",
      campaignId: "plan-1",
    });
    expect(parseRoute("/campaigns/plan-1/history")).toEqual({
      name: "history",
      path: "/campaigns/plan-1/history",
      campaignId: "plan-1",
    });
    expect(parseRoute("/unknown/route")).toEqual({ name: "overview", path: "/" });

    expect(getRouteTitle({ name: "run-test", path: "/campaigns/p1/run", campaignId: "p1" })).toBe(
      "Run My Access Test | ContextFence",
    );
  });
});
