import { ContextFenceError, ErrorCode } from "../domain/errors";

export interface TeamworkGraphQueryConfig {
  queryKey: string;
  queryVersion: string;
  requiredCanaryFields: string[];
  timeoutMs: number;
  maxCheckpointAgeMs: number;
}

const DEFAULT_TIMEOUT_MS = 8_000;
const MAX_TIMEOUT_MS = 25_000;
const DEFAULT_MAX_CHECKPOINT_AGE_MS = 24 * 60 * 60 * 1000;

function parseBoundedPositiveInt(raw: string | undefined, fallback: number, max: number): number {
  if (!raw) {
    return fallback;
  }
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return Math.min(parsed, max);
}

/**
 * Loads server-side Teamwork Graph query configuration from Forge environment variables.
 * Rejects missing configuration rather than inventing a speculative traversal.
 */
export function loadTeamworkGraphConfig(
  env: Record<string, string | undefined> = process.env,
): TeamworkGraphQueryConfig {
  const queryKey = env.TWG_QUERY_KEY?.trim() ?? "";
  const queryVersion = env.TWG_QUERY_VERSION?.trim() ?? "";

  if (!queryKey || !queryVersion) {
    throw new ContextFenceError(
      ErrorCode.TEAMWORK_GRAPH_QUERY_NOT_FOUND,
      "Teamwork Graph query key and version are not configured. Complete tenant POC validation first.",
    );
  }

  return {
    queryKey,
    queryVersion,
    requiredCanaryFields: ["id", "externalObjectId"],
    timeoutMs: parseBoundedPositiveInt(env.TWG_TIMEOUT_MS, DEFAULT_TIMEOUT_MS, MAX_TIMEOUT_MS),
    maxCheckpointAgeMs: parseBoundedPositiveInt(
      env.TWG_MAX_CHECKPOINT_AGE_MS,
      DEFAULT_MAX_CHECKPOINT_AGE_MS,
      7 * 24 * 60 * 60 * 1000,
    ),
  };
}
