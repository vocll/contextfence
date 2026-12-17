import type Resolver from "@forge/resolver";
import { withSafeResolver, type AppContainer } from "./shared";

export function registerParticipantResolvers(resolver: Resolver, container: AppContainer): void {
  resolver.define(
    "listParticipants",
    withSafeResolver(container, "listParticipants", async (auth, payload) => {
      return container.campaignService.listParticipants(auth, payload.campaignId as string);
    }),
  );

  resolver.define(
    "addParticipant",
    withSafeResolver(container, "addParticipant", async (auth, payload) => {
      return container.campaignService.addParticipant(auth, {
        campaignId: payload.campaignId as string,
        accountId: payload.accountId as string,
        displayLabel: payload.displayLabel as string,
        roleLabel: payload.roleLabel as string,
      });
    }),
  );

  resolver.define(
    "deactivateParticipant",
    withSafeResolver(container, "deactivateParticipant", async (auth, payload) => {
      return container.campaignService.deactivateParticipant(auth, {
        campaignId: payload.campaignId as string,
        participantId: payload.participantId as string,
      });
    }),
  );
}
