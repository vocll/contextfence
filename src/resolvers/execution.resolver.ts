import type Resolver from "@forge/resolver";
import { withSafeResolver, type AppContainer } from "./shared";

export function registerExecutionResolvers(resolver: Resolver, container: AppContainer): void {
  resolver.define(
    "startCycle",
    withSafeResolver(container, "startCycle", async (auth, payload) => {
      return container.executionService.startCycle(auth, payload.campaignId as string);
    }),
  );

  resolver.define(
    "runMyAccessTest",
    withSafeResolver(container, "runMyAccessTest", async (auth, payload) => {
      // Strictly passes only cycleId; caller identity is bound by AuthContextService.
      return container.executionService.runMyAccessTest(auth, payload.cycleId as string);
    }),
  );

  resolver.define(
    "finalizeCycle",
    withSafeResolver(container, "finalizeCycle", async (auth, payload) => {
      return container.executionService.finalizeCycle(auth, payload.cycleId as string);
    }),
  );

  resolver.define(
    "getCycleResults",
    withSafeResolver(container, "getCycleResults", async (auth, payload) => {
      return container.evidenceService.getCycleResults(auth, payload.cycleId as string);
    }),
  );

  resolver.define(
    "getRunEvidence",
    withSafeResolver(container, "getRunEvidence", async (auth, payload) => {
      return container.evidenceService.getRunEvidence(auth, payload.runId as string);
    }),
  );
}
