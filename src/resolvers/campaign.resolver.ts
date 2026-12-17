import type Resolver from "@forge/resolver";
import type { CampaignStatusValue, VisibilityCell } from "../domain/types";
import { withSafeResolver, type AppContainer } from "./shared";

export function registerCampaignResolvers(resolver: Resolver, container: AppContainer): void {
  resolver.define(
    "listCampaigns",
    withSafeResolver(container, "listCampaigns", async (auth) => {
      return container.campaignService.listCampaigns(auth);
    }),
  );

  resolver.define(
    "createCampaign",
    withSafeResolver(container, "createCampaign", async (auth, payload) => {
      return container.campaignService.createCampaign(auth, {
        name: payload.name as string,
      });
    }),
  );

  resolver.define(
    "getCampaignDetails",
    withSafeResolver(container, "getCampaignDetails", async (auth, payload) => {
      return container.campaignService.getCampaignDetails(auth, payload.campaignId as string);
    }),
  );

  resolver.define(
    "updateCampaign",
    withSafeResolver(container, "updateCampaign", async (auth, payload) => {
      return container.campaignService.updateCampaign(auth, {
        campaignId: payload.campaignId as string,
        ...(payload.name !== undefined ? { name: payload.name as string } : {}),
        ...(payload.status !== undefined ? { status: payload.status as CampaignStatusValue } : {}),
      });
    }),
  );

  resolver.define(
    "archiveCampaign",
    withSafeResolver(container, "archiveCampaign", async (auth, payload) => {
      return container.campaignService.archiveCampaign(auth, payload.campaignId as string);
    }),
  );

  resolver.define(
    "getVisibilityMatrix",
    withSafeResolver(container, "getVisibilityMatrix", async (auth, payload) => {
      return container.campaignService.getVisibilityMatrix(auth, payload.campaignId as string);
    }),
  );

  resolver.define(
    "saveVisibilityMatrix",
    withSafeResolver(container, "saveVisibilityMatrix", async (auth, payload) => {
      return container.campaignService.saveVisibilityMatrix(auth, {
        campaignId: payload.campaignId as string,
        expectations: payload.expectations as VisibilityCell[],
      });
    }),
  );
}
