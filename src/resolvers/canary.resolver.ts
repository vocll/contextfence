import type Resolver from "@forge/resolver";
import type { CheckpointTypeValue } from "../domain/types";
import { withSafeResolver, type AppContainer } from "./shared";

export function registerCanaryResolvers(resolver: Resolver, container: AppContainer): void {
  resolver.define(
    "listCanaries",
    withSafeResolver(container, "listCanaries", async (auth, payload) => {
      return container.canaryService.listCanaries(auth, payload.campaignId as string);
    }),
  );

  resolver.define(
    "registerCanary",
    withSafeResolver(container, "registerCanary", async (auth, payload) => {
      return container.canaryService.registerCanary(auth, {
        campaignId: payload.campaignId as string,
        provider: payload.provider as string,
        externalObjectId: payload.externalObjectId as string,
        label: payload.label as string,
        ...(payload.sourceUrl !== undefined ? { sourceUrl: payload.sourceUrl as string } : {}),
        ...(payload.isPositiveControl !== undefined
          ? { isPositiveControl: payload.isPositiveControl as boolean }
          : {}),
        ...(payload.checkpointType !== undefined
          ? { checkpointType: payload.checkpointType as CheckpointTypeValue }
          : {}),
        ...(payload.lastConfirmedIndexAt !== undefined
          ? { lastConfirmedIndexAt: payload.lastConfirmedIndexAt as string }
          : {}),
      });
    }),
  );

  resolver.define(
    "updateCanary",
    withSafeResolver(container, "updateCanary", async (auth, payload) => {
      return container.canaryService.updateCanary(auth, {
        campaignId: payload.campaignId as string,
        canaryId: payload.canaryId as string,
        ...(payload.confirmedAt !== undefined
          ? { confirmedAt: payload.confirmedAt as string }
          : {}),
        ...(payload.isPositiveControl !== undefined
          ? { isPositiveControl: payload.isPositiveControl as boolean }
          : {}),
      });
    }),
  );

  resolver.define(
    "deactivateCanary",
    withSafeResolver(container, "deactivateCanary", async (auth, payload) => {
      return container.canaryService.deactivateCanary(auth, {
        campaignId: payload.campaignId as string,
        canaryId: payload.canaryId as string,
      });
    }),
  );
}
