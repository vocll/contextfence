import Resolver from "@forge/resolver";
import { registerCampaignResolvers } from "./campaign.resolver";
import { registerCanaryResolvers } from "./canary.resolver";
import { registerDiagnosticResolvers } from "./diagnostic.resolver";
import { registerExecutionResolvers } from "./execution.resolver";
import { registerParticipantResolvers } from "./participant.resolver";
import { registerRegressionResolvers } from "./regression.resolver";
import { createAppContainer, type AppContainer } from "./shared";

export function buildResolverDefinitions(container: AppContainer = createAppContainer()) {
  const resolver = new Resolver();
  registerDiagnosticResolvers(resolver, container);
  registerCampaignResolvers(resolver, container);
  registerCanaryResolvers(resolver, container);
  registerParticipantResolvers(resolver, container);
  registerExecutionResolvers(resolver, container);
  registerRegressionResolvers(resolver, container);
  return resolver.getDefinitions();
}
