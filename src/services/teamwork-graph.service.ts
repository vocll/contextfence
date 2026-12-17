import api, { type APIResponse } from "@forge/api";
import { loadTeamworkGraphConfig, type TeamworkGraphQueryConfig } from "../config/teamwork-graph";
import { ContextFenceError, ErrorCode, type ErrorCodeValue } from "../domain/errors";
import { logEvent } from "../shared/logger";

export interface GraphQLErrorItem {
  message: string;
  extensions?: Record<string, unknown>;
}

export interface TeamworkGraphRawResponse {
  querySucceeded: boolean;
  queryKeyVersion: string;
  data: unknown;
  graphErrors: GraphQLErrorItem[];
  errorCode?: ErrorCodeValue;
  httpStatus?: number;
}

export interface TeamworkGraphTransport {
  executeAsCurrentUser(input: {
    query: string;
    variables: Record<string, unknown>;
    operationName?: string;
    extensions?: Record<string, unknown>;
  }): Promise<Pick<APIResponse, "ok" | "status" | "statusText" | "json" | "text">>;
}

const defaultTransport: TeamworkGraphTransport = {
  async executeAsCurrentUser({ query, variables, operationName, extensions }) {
    // Always invoke api.asUser() with zero arguments so Forge runs strictly under the caller's token.
    return api.asUser().requestTeamworkGraph(query, variables, operationName, extensions);
  },
};

export function classifyTeamworkGraphErrorText(
  status: number | undefined,
  rawBodyOrMessage: string,
): ErrorCodeValue {
  const upper = rawBodyOrMessage.toUpperCase();

  if (upper.includes("TIMEOUT") || upper.includes("TIMED OUT") || upper.includes("ABORT")) {
    return ErrorCode.QUERY_TIMEOUT;
  }
  if (upper.includes("FEATURE_UNAVAILABLE") || upper.includes("FEATURE UNAVAILABLE")) {
    return ErrorCode.TEAMWORK_GRAPH_FEATURE_UNAVAILABLE;
  }
  if (
    status === 401 ||
    status === 403 ||
    upper.includes("FORGE_SCOPE_MISSING") ||
    upper.includes("INSUFFICIENT_SCOPES") ||
    upper.includes("UNAUTHORIZED") ||
    upper.includes("FORBIDDEN")
  ) {
    return ErrorCode.FORGE_SCOPE_MISSING;
  }
  if (
    status === 404 ||
    upper.includes("NOT_FOUND") ||
    upper.includes("PERSISTED_QUERY_NOT_FOUND") ||
    upper.includes("QUERY_NOT_FOUND")
  ) {
    return ErrorCode.TEAMWORK_GRAPH_QUERY_NOT_FOUND;
  }

  return ErrorCode.TEAMWORK_GRAPH_QUERY_FAILED;
}

function extractGraphQLErrors(payload: unknown): GraphQLErrorItem[] {
  if (typeof payload !== "object" || payload === null) {
    return [];
  }
  const rawErrors = (payload as { errors?: unknown }).errors;
  if (!Array.isArray(rawErrors)) {
    return [];
  }

  return rawErrors.map((err) => {
    if (typeof err === "object" && err !== null) {
      const record = err as Record<string, unknown>;
      return {
        message: typeof record.message === "string" ? record.message : "GraphQL execution error",
        ...(typeof record.extensions === "object" && record.extensions !== null
          ? { extensions: record.extensions as Record<string, unknown> }
          : {}),
      };
    }
    return { message: String(err) };
  });
}

export const CURATED_OBJECTS_QUERY_KEY = "curated:objects";

const CURATED_OBJECTS_GRAPHQL = `
query contextfence_ObjectsLookup($externalObjectIds: [ID!]!) {
  objects(ids: $externalObjectIds) {
    data {
      __typename
      ... on ExternalDocument {
        id
        externalId
        thirdPartyId
        title
        displayName
        url
        provider {
          id
          name
        }
      }
      ... on ConfluencePage {
        id
        title
      }
      ... on JiraWorkItem {
        id
        key
        summary
      }
      ... on AtlassianProject {
        id
        key
        name
      }
    }
  }
}
`.trim();

const PERSISTED_CUSTOM_QUERY_GRAPHQL = `
query contextfence_PersistedLookup($queryKey: String!, $queryParams: CypherRequestParams) {
  customQuery(queryKey: $queryKey, queryParams: $queryParams) {
    edges {
      node {
        columns {
          key
          value {
            ... on CypherQueryResultNode {
              id
              data {
                __typename
                ... on ExternalDocument {
                  id
                  externalId
                  thirdPartyId
                  title
                  displayName
                  url
                }
              }
            }
            ... on CypherQueryResultListNode {
              nodes {
                id
                data {
                  __typename
                  ... on ExternalDocument {
                    id
                    externalId
                    thirdPartyId
                    title
                    displayName
                    url
                  }
                }
              }
            }
          }
        }
      }
    }
  }
}
`.trim();

export function buildTeamworkGraphRequest(
  config: TeamworkGraphQueryConfig,
  externalObjectIds: readonly string[],
): {
  query: string;
  operationName: string;
  variables: Record<string, unknown>;
} {
  const uniqueIds = Array.from(new Set(externalObjectIds));

  if (config.queryKey === CURATED_OBJECTS_QUERY_KEY) {
    return {
      query: CURATED_OBJECTS_GRAPHQL,
      operationName: "contextfence_ObjectsLookup",
      variables: {
        externalObjectIds: uniqueIds,
      },
    };
  }

  return {
    query: PERSISTED_CUSTOM_QUERY_GRAPHQL,
    operationName: "contextfence_PersistedLookup",
    variables: {
      queryKey: config.queryKey,
      queryParams: {
        externalObjectIds: uniqueIds,
      },
    },
  };
}

export class TeamworkGraphService {
  private readonly transport: TeamworkGraphTransport;
  private readonly configLoader: () => TeamworkGraphQueryConfig;

  constructor(
    transport: TeamworkGraphTransport = defaultTransport,
    configLoader: () => TeamworkGraphQueryConfig = () => loadTeamworkGraphConfig(),
  ) {
    this.transport = transport;
    this.configLoader = configLoader;
  }

  async queryVisibleCanaries(
    externalObjectIds: readonly string[],
  ): Promise<TeamworkGraphRawResponse> {
    let config: TeamworkGraphQueryConfig;
    try {
      config = this.configLoader();
    } catch (error) {
      const code =
        error instanceof ContextFenceError ? error.code : ErrorCode.TEAMWORK_GRAPH_QUERY_NOT_FOUND;
      return {
        querySucceeded: false,
        queryKeyVersion: "UNCONFIGURED",
        data: null,
        graphErrors: [{ message: "Teamwork Graph query is not configured." }],
        errorCode: code,
      };
    }

    const queryKeyVersion = `${config.queryKey}@${config.queryVersion}`;
    const request = buildTeamworkGraphRequest(config, externalObjectIds);

    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new ContextFenceError(ErrorCode.QUERY_TIMEOUT));
        }, config.timeoutMs);
      });

      const response = await Promise.race([
        this.transport.executeAsCurrentUser({
          query: request.query,
          operationName: request.operationName,
          variables: request.variables,
        }),
        timeoutPromise,
      ]);

      if (!response.ok) {
        const bodyText = await response.text().catch(() => response.statusText);
        const errorCode = classifyTeamworkGraphErrorText(response.status, bodyText);
        logEvent("warn", "Teamwork Graph HTTP error", {
          errorCode,
          httpStatus: response.status,
          queryKeyVersion,
        });
        return {
          querySucceeded: false,
          queryKeyVersion,
          data: null,
          graphErrors: [{ message: `HTTP ${response.status}` }],
          errorCode,
          httpStatus: response.status,
        };
      }

      const payload: unknown = await response.json();
      if (typeof payload !== "object" || payload === null) {
        return {
          querySucceeded: false,
          queryKeyVersion,
          data: null,
          graphErrors: [{ message: "Malformed GraphQL JSON envelope." }],
          errorCode: ErrorCode.GRAPH_EXECUTION_ERROR,
          httpStatus: response.status,
        };
      }

      const typedPayload = payload as { data?: unknown; errors?: unknown };
      const graphErrors = extractGraphQLErrors(typedPayload);
      if (graphErrors.length > 0) {
        const firstExtensionCode = graphErrors
          .map((item) => {
            if (typeof item.extensions?.code === "string") {
              return item.extensions.code;
            }
            if (typeof item.extensions?.errorType === "string") {
              return item.extensions.errorType;
            }
            return item.message;
          })
          .join(" ");
        const specificCode = classifyTeamworkGraphErrorText(response.status, firstExtensionCode);
        const finalCode =
          specificCode === ErrorCode.TEAMWORK_GRAPH_QUERY_FAILED
            ? ErrorCode.GRAPH_EXECUTION_ERROR
            : specificCode;

        logEvent("warn", "Teamwork Graph returned GraphQL errors", {
          errorCode: finalCode,
          httpStatus: response.status,
          queryKeyVersion,
          graphErrorMessages: graphErrors.map((item) => item.message),
        });

        return {
          querySucceeded: false,
          queryKeyVersion,
          data: typedPayload.data ?? null,
          graphErrors,
          errorCode: finalCode,
          httpStatus: response.status,
        };
      }

      return {
        querySucceeded: true,
        queryKeyVersion,
        data: typedPayload.data ?? null,
        graphErrors: [],
        httpStatus: response.status,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const errorStatus =
        typeof error === "object" &&
        error !== null &&
        "status" in error &&
        typeof error.status === "number"
          ? error.status
          : undefined;
      const errorCode =
        error instanceof ContextFenceError
          ? error.code
          : classifyTeamworkGraphErrorText(errorStatus, message);

      logEvent("warn", "Teamwork Graph transport exception", {
        errorCode,
        ...(errorStatus !== undefined ? { httpStatus: errorStatus } : {}),
        queryKeyVersion,
      });

      return {
        querySucceeded: false,
        queryKeyVersion,
        data: null,
        graphErrors: [{ message }],
        errorCode,
        ...(errorStatus !== undefined ? { httpStatus: errorStatus } : {}),
      };
    } finally {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    }
  }
}
