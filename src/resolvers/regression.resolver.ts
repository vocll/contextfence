import type Resolver from "@forge/resolver";
import { parseUuid } from "../domain/validation";
import { withSafeResolver, type AppContainer } from "./shared";

export function registerRegressionResolvers(resolver: Resolver, container: AppContainer): void {
  resolver.define(
    "listCycles",
    withSafeResolver(container, "listCycles", async (auth, payload) => {
      return container.regressionService.listCycles(auth, payload.campaignId as string);
    }),
  );

  resolver.define(
    "compareRuns",
    withSafeResolver(container, "compareRuns", async (auth, payload) => {
      return container.regressionService.compareRuns(auth, {
        earlierRunId: payload.earlierRunId as string,
        laterRunId: payload.laterRunId as string,
      });
    }),
  );

  resolver.define(
    "getAuditHistory",
    withSafeResolver(container, "getAuditHistory", async (auth, payload) => {
      const campaignId = parseUuid(payload.campaignId, "campaignId");
      return container.auditService.getAuditHistory(auth, campaignId);
    }),
  );
}
