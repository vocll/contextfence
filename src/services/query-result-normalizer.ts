import type { ErrorCodeValue } from "../domain/errors";
import type { CanaryDocument, ObservedCanary } from "../domain/types";
import type { TeamworkGraphRawResponse } from "./teamwork-graph.service";

export interface NormalizedGraphResult {
  querySucceeded: boolean;
  queryKeyVersion: string;
  observedExternalIds: Set<string>;
  observedCanaries: ObservedCanary[];
  graphErrors: string[];
  errorCode?: ErrorCodeValue;
}

const CANDIDATE_ID_KEYS = ["externalObjectId", "externalId", "objectId", "id", "ari"] as const;
const MAX_TRAVERSAL_DEPTH = 12;

function collectCandidateIdentifiers(
  value: unknown,
  registeredIds: Set<string>,
  found: Set<string>,
  visited: WeakSet<object>,
  depth = 0,
): void {
  if (depth > MAX_TRAVERSAL_DEPTH || value === null || value === undefined) {
    return;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (registeredIds.has(trimmed)) {
      found.add(trimmed);
    }
    return;
  }

  if (typeof value !== "object") {
    return;
  }

  if (visited.has(value)) {
    return;
  }
  visited.add(value);

  if (Array.isArray(value)) {
    for (const item of value) {
      collectCandidateIdentifiers(item, registeredIds, found, visited, depth + 1);
    }
    return;
  }

  const record = value as Record<string, unknown>;
  // Never infer visibility from an outer wrapper such as ObjectResult { id, data: null }
  // when the hydrated object payload itself is absent.
  if (Object.prototype.hasOwnProperty.call(record, "data") && record.data === null) {
    return;
  }

  for (const key of CANDIDATE_ID_KEYS) {
    const candidate = record[key];
    if (typeof candidate === "string") {
      const trimmed = candidate.trim();
      if (registeredIds.has(trimmed)) {
        found.add(trimmed);
      }
    }
  }

  for (const child of Object.values(record)) {
    if (typeof child === "object" && child !== null) {
      collectCandidateIdentifiers(child, registeredIds, found, visited, depth + 1);
    }
  }
}

export class QueryResultNormalizer {
  normalize(
    raw: TeamworkGraphRawResponse,
    registeredCanaries: readonly CanaryDocument[],
  ): NormalizedGraphResult {
    const activeCanaries = registeredCanaries.filter((canary) => canary.active);
    const registeredExternalIds = new Set(activeCanaries.map((c) => c.externalObjectId.trim()));
    const graphErrors = raw.graphErrors.map((item) => item.message);
    const observedExternalIds = new Set<string>();

    if (
      raw.querySucceeded &&
      graphErrors.length === 0 &&
      raw.data !== null &&
      raw.data !== undefined
    ) {
      collectCandidateIdentifiers(
        raw.data,
        registeredExternalIds,
        observedExternalIds,
        new WeakSet(),
      );
    }

    const observedCanaries: ObservedCanary[] = activeCanaries.map((canary) => ({
      externalObjectId: canary.externalObjectId,
      visible:
        raw.querySucceeded &&
        graphErrors.length === 0 &&
        observedExternalIds.has(canary.externalObjectId.trim()),
    }));

    return {
      querySucceeded: raw.querySucceeded && graphErrors.length === 0,
      queryKeyVersion: raw.queryKeyVersion,
      observedExternalIds,
      observedCanaries,
      graphErrors,
      ...(raw.errorCode ? { errorCode: raw.errorCode } : {}),
    };
  }
}
