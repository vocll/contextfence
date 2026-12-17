import { describe, expect, it } from "vitest";
import { ErrorCode } from "../../src/domain/errors";
import { QueryResultNormalizer } from "../../src/services/query-result-normalizer";
import {
  TeamworkGraphService,
  type TeamworkGraphTransport,
} from "../../src/services/teamwork-graph.service";

const testConfig = {
  queryKey: "twg-external-docs",
  queryVersion: "1.0.0",
  requiredCanaryFields: ["id", "externalObjectId"],
  timeoutMs: 500,
  maxCheckpointAgeMs: 86_400_000,
};

describe("Teamwork Graph transport and GraphQL error preservation", () => {
  const normalizer = new QueryResultNormalizer();

  it("classifies Forge ProxyRequestError status 403 as FORGE_SCOPE_MISSING", async () => {
    const transport: TeamworkGraphTransport = {
      async executeAsCurrentUser() {
        const err = Object.assign(new Error("Proxy rejected request"), { status: 403 });
        throw err;
      },
    };

    const service = new TeamworkGraphService(transport, () => testConfig);
    const raw = await service.queryVisibleCanaries(["ext-1"]);
    expect(raw.querySucceeded).toBe(false);
    expect(raw.errorCode).toBe(ErrorCode.FORGE_SCOPE_MISSING);
    expect(raw.httpStatus).toBe(403);
  });

  it("treats null or non-object HTTP 200 GraphQL response as GRAPH_EXECUTION_ERROR", async () => {
    const transport: TeamworkGraphTransport = {
      async executeAsCurrentUser() {
        return {
          ok: true,
          status: 200,
          statusText: "OK",
          async json() {
            return null;
          },
          async text() {
            return "null";
          },
        };
      },
    };

    const service = new TeamworkGraphService(transport, () => testConfig);
    const raw = await service.queryVisibleCanaries(["ext-1"]);
    expect(raw.querySucceeded).toBe(false);
    expect(raw.errorCode).toBe(ErrorCode.GRAPH_EXECUTION_ERROR);

    const normalized = normalizer.normalize(raw, []);
    expect(normalized.querySucceeded).toBe(false);
  });

  it("maps HTTP 200 NOT_FOUND GraphQL extension error to TEAMWORK_GRAPH_QUERY_NOT_FOUND", async () => {
    const transport: TeamworkGraphTransport = {
      async executeAsCurrentUser() {
        return {
          ok: true,
          status: 200,
          statusText: "OK",
          async json() {
            return {
              errors: [{ message: "Persisted query missing", extensions: { code: "NOT_FOUND" } }],
            };
          },
          async text() {
            return "";
          },
        };
      },
    };

    const service = new TeamworkGraphService(transport, () => testConfig);
    const raw = await service.queryVisibleCanaries(["ext-1"]);
    expect(raw.querySucceeded).toBe(false);
    expect(raw.errorCode).toBe(ErrorCode.TEAMWORK_GRAPH_QUERY_NOT_FOUND);
    expect(raw.graphErrors[0]?.message).toBe("Persisted query missing");
  });
});
