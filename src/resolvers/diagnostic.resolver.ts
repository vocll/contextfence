import type Resolver from "@forge/resolver";
import type { CurrentUserView, HealthCheckResponse } from "../domain/types";
import { nowUtcIso } from "../shared/time";
import { withSafeResolver, type AppContainer } from "./shared";

export function registerDiagnosticResolvers(resolver: Resolver, container: AppContainer): void {
  resolver.define(
    "healthCheck",
    withSafeResolver(container, "healthCheck", async (): Promise<HealthCheckResponse> => {
      const migrationVersionCount = await container.getMigrationCount();
      return {
        status: "ok",
        timestamp: nowUtcIso(),
        migrationVersionCount,
      };
    }),
  );

  resolver.define(
    "getCurrentUser",
    withSafeResolver(container, "getCurrentUser", async (auth): Promise<CurrentUserView> => {
      const [allPlans, assignedCampaignIds] = await Promise.all([
        container.campaignRepo.listByTenant(auth.tenantId),
        container.participantRepo.listCampaignIdsForAccount(auth.tenantId, auth.accountId),
      ]);
      const createdAny = allPlans.some((plan) => plan.createdBy === auth.accountId);
      return {
        accountId: auth.accountId,
        tenantId: auth.tenantId,
        isAdmin: createdAny || assignedCampaignIds.length === 0,
        assignedCampaignIds,
      };
    }),
  );
}
