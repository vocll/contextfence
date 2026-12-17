import type { Request } from "@forge/resolver";
import { toSafeErrorPayload, type SafeErrorPayload } from "../domain/errors";
import type { AuthContext } from "../domain/types";
import { assertPlainObject } from "../domain/validation";
import { ensureSchemaMigrated } from "../migrations";
import { AuditRepository } from "../repositories/audit.repository";
import { CampaignRepository } from "../repositories/campaign.repository";
import { CanaryRepository } from "../repositories/canary.repository";
import { CycleRepository } from "../repositories/cycle.repository";
import { ExpectationRepository } from "../repositories/expectation.repository";
import { ParticipantRepository } from "../repositories/participant.repository";
import { ResultRepository } from "../repositories/result.repository";
import { RunRepository } from "../repositories/run.repository";
import { forgeSqlExecutor, type SqlExecutor } from "../repositories/sql";
import { AuditService } from "../services/audit.service";
import { AuthContextService, AuthorizationPolicy } from "../services/auth-context.service";
import { CampaignService } from "../services/campaign.service";
import { CanaryService } from "../services/canary.service";
import { EvidenceService } from "../services/evidence.service";
import { RegressionService } from "../services/regression.service";
import { TeamworkGraphService } from "../services/teamwork-graph.service";
import { TestExecutionService } from "../services/test-execution.service";
import { logEvent } from "../shared/logger";

export type ResolverEnvelope<T> = { ok: true; data: T } | { ok: false; error: SafeErrorPayload };

export interface AppContainer {
  authContextService: AuthContextService;
  campaignRepo: CampaignRepository;
  participantRepo: ParticipantRepository;
  campaignService: CampaignService;
  canaryService: CanaryService;
  executionService: TestExecutionService;
  evidenceService: EvidenceService;
  regressionService: RegressionService;
  auditService: AuditService;
  ensureMigrated: () => Promise<void>;
  getMigrationCount: () => Promise<number>;
}

export function createAppContainer(options?: {
  sqlExecutor?: SqlExecutor;
  authContextService?: AuthContextService;
  teamworkGraphService?: TeamworkGraphService;
  ensureMigrated?: () => Promise<void>;
  getMigrationCount?: () => Promise<number>;
}): AppContainer {
  const executor = options?.sqlExecutor ?? forgeSqlExecutor;
  const authContextService = options?.authContextService ?? new AuthContextService();
  const authPolicy = new AuthorizationPolicy();

  const campaignRepo = new CampaignRepository(executor);
  const canaryRepo = new CanaryRepository(executor);
  const participantRepo = new ParticipantRepository(executor);
  const expectationRepo = new ExpectationRepository(executor);
  const cycleRepo = new CycleRepository(executor);
  const runRepo = new RunRepository(executor);
  const resultRepo = new ResultRepository(executor);
  const auditRepo = new AuditRepository(executor);

  const auditService = new AuditService({
    auditRepo,
    campaignRepo,
    canaryRepo,
    participantRepo,
    cycleRepo,
    runRepo,
    authPolicy,
  });

  const campaignService = new CampaignService({
    campaignRepo,
    canaryRepo,
    participantRepo,
    expectationRepo,
    cycleRepo,
    runRepo,
    resultRepo,
    auditService,
    authPolicy,
  });

  const canaryService = new CanaryService({
    campaignRepo,
    canaryRepo,
    participantRepo,
    auditService,
    authPolicy,
  });

  const executionService = new TestExecutionService({
    campaignRepo,
    canaryRepo,
    participantRepo,
    expectationRepo,
    cycleRepo,
    runRepo,
    resultRepo,
    teamworkGraphService: options?.teamworkGraphService ?? new TeamworkGraphService(),
    auditService,
    authPolicy,
  });

  const evidenceService = new EvidenceService({
    campaignRepo,
    canaryRepo,
    participantRepo,
    cycleRepo,
    runRepo,
    resultRepo,
    authPolicy,
  });

  const regressionService = new RegressionService({
    campaignRepo,
    canaryRepo,
    participantRepo,
    cycleRepo,
    runRepo,
    resultRepo,
    evidenceService,
    authPolicy,
  });

  return {
    authContextService,
    campaignRepo,
    participantRepo,
    campaignService,
    canaryService,
    executionService,
    evidenceService,
    regressionService,
    auditService,
    ensureMigrated: options?.ensureMigrated ?? (() => ensureSchemaMigrated()),
    getMigrationCount:
      options?.getMigrationCount ??
      (async () => {
        const { getMigrationVersionsCount } = await import("../migrations");
        return getMigrationVersionsCount();
      }),
  };
}

export function withSafeResolver<TResult>(
  container: AppContainer,
  resolverName: string,
  handler: (auth: AuthContext, payload: Record<string, unknown>) => Promise<TResult>,
) {
  return async (request: Request<unknown>): Promise<ResolverEnvelope<TResult>> => {
    try {
      await container.ensureMigrated();
      const auth = container.authContextService.resolveAuthContext(request);
      const payload = assertPlainObject(request.payload ?? {}, "payload");
      const data = await handler(auth, payload);
      return { ok: true, data };
    } catch (error) {
      const safeError = toSafeErrorPayload(error);
      logEvent("warn", `Resolver ${resolverName} returned safe error`, {
        resolverName,
        code: safeError.code,
      });
      return { ok: false, error: safeError };
    }
  };
}
