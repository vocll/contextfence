import { describe, expect, it } from "vitest";
import { loadTeamworkGraphConfig } from "../../src/config/teamwork-graph";
import { ContextFenceError, ErrorCode } from "../../src/domain/errors";
import {
  buildTeamworkGraphRequest,
  CURATED_OBJECTS_QUERY_KEY,
  classifyTeamworkGraphErrorText,
  TeamworkGraphService,
  type TeamworkGraphTransport,
} from "../../src/services/teamwork-graph.service";

const validConfig = {
  queryKey: "twg-external-docs-v1",
  queryVersion: "1.0.0",
  requiredCanaryFields: ["id", "externalObjectId"],
  timeoutMs: 200,
  maxCheckpointAgeMs: 86_400_000,
};

describe("TeamworkGraphService and config boundary", () => {
  it("throws TEAMWORK_GRAPH_QUERY_NOT_FOUND when env query configuration is missing", () => {
    expect(() => loadTeamworkGraphConfig({})).toThrowError(ContextFenceError);
    try {
      loadTeamworkGraphConfig({});
    } catch (error) {
      expect((error as ContextFenceError).code).toBe(ErrorCode.TEAMWORK_GRAPH_QUERY_NOT_FOUND);
    }
  });

  it("preserves HTTP-200 GraphQL errors rather than treating empty data as valid absence", async () => {
    const transport: TeamworkGraphTransport = {
      async executeAsCurrentUser() {
        return {
          ok: true,
          status: 200,
          statusText: "OK",
          async json() {
            return {
              data: null,
              errors: [
                {
                  message: "FEATURE_UNAVAILABLE for current tenant",
                  extensions: { code: "FEATURE_UNAVAILABLE" },
                },
              ],
            };
          },
          async text() {
            return "";
          },
        };
      },
    };

    const service = new TeamworkGraphService(transport, () => validConfig);
    const result = await service.queryVisibleCanaries(["ext-1"]);

    expect(result.querySucceeded).toBe(false);
    expect(result.errorCode).toBe(ErrorCode.TEAMWORK_GRAPH_FEATURE_UNAVAILABLE);
    expect(result.graphErrors).toHaveLength(1);
    expect(result.queryKeyVersion).toBe("twg-external-docs-v1@1.0.0");
  });

  it("returns QUERY_TIMEOUT on slow Teamwork Graph requests within bounded timeout", async () => {
    const slowTransport: TeamworkGraphTransport = {
      executeAsCurrentUser() {
        return new Promise((resolve) => {
          setTimeout(() => {
            resolve({
              ok: true,
              status: 200,
              statusText: "OK",
              async json() {
                return { data: {} };
              },
              async text() {
                return "";
              },
            });
          }, 500);
        });
      },
    };

    const service = new TeamworkGraphService(slowTransport, () => ({
      ...validConfig,
      timeoutMs: 25,
    }));
    const result = await service.queryVisibleCanaries(["ext-1"]);

    expect(result.querySucceeded).toBe(false);
    expect(result.errorCode).toBe(ErrorCode.QUERY_TIMEOUT);
  });

  it("classifies transport status codes and error keywords accurately", () => {
    expect(classifyTeamworkGraphErrorText(403, "Forbidden")).toBe(ErrorCode.FORGE_SCOPE_MISSING);
    expect(classifyTeamworkGraphErrorText(404, "Query not found")).toBe(
      ErrorCode.TEAMWORK_GRAPH_QUERY_NOT_FOUND,
    );
    expect(classifyTeamworkGraphErrorText(200, "FEATURE_UNAVAILABLE")).toBe(
      ErrorCode.TEAMWORK_GRAPH_FEATURE_UNAVAILABLE,
    );
    expect(classifyTeamworkGraphErrorText(502, "Bad gateway")).toBe(
      ErrorCode.TEAMWORK_GRAPH_QUERY_FAILED,
    );
  });

  it("builds valid Teamwork Graph requests for curated objects and persisted customQuery keys", () => {
    const curated = buildTeamworkGraphRequest(
      {
        ...validConfig,
        queryKey: CURATED_OBJECTS_QUERY_KEY,
      },
      ["ari:doc:1", "ari:doc:1", "ari:doc:2"],
    );
    expect(curated.operationName).toBe("contextfence_ObjectsLookup");
    expect(curated.query).toContain("objects(ids: $externalObjectIds)");
    expect(curated.query).not.toContain("objects(ids: $externalObjectIds) {\n    id");
    expect(curated.variables).toEqual({
      externalObjectIds: ["ari:doc:1", "ari:doc:2"],
    });

    const persisted = buildTeamworkGraphRequest(validConfig, ["ari:doc:1"]);
    expect(persisted.operationName).toBe("contextfence_PersistedLookup");
    expect(persisted.query).toContain(
      "customQuery(queryKey: $queryKey, queryParams: $queryParams)",
    );
    expect(persisted.variables).toEqual({
      queryKey: "twg-external-docs-v1",
      queryParams: { externalObjectIds: ["ari:doc:1"] },
    });
  });
});
