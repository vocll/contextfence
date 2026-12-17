import { InputValidationError } from "./validation";

export const ErrorCode = {
  AUTHENTICATION_REQUIRED: "AUTHENTICATION_REQUIRED",
  NOT_ASSIGNED_TO_CAMPAIGN: "NOT_ASSIGNED_TO_CAMPAIGN",
  FORBIDDEN_ADMIN_ONLY: "FORBIDDEN_ADMIN_ONLY",
  CAMPAIGN_NOT_FOUND: "CAMPAIGN_NOT_FOUND",
  CANARY_NOT_REGISTERED: "CANARY_NOT_REGISTERED",
  PARTICIPANT_NOT_FOUND: "PARTICIPANT_NOT_FOUND",
  CYCLE_NOT_FOUND: "CYCLE_NOT_FOUND",
  RUN_NOT_FOUND: "RUN_NOT_FOUND",
  TENANT_SCOPE_VIOLATION: "TENANT_SCOPE_VIOLATION",
  FORGE_SCOPE_MISSING: "FORGE_SCOPE_MISSING",
  TEAMWORK_GRAPH_FEATURE_UNAVAILABLE: "TEAMWORK_GRAPH_FEATURE_UNAVAILABLE",
  TEAMWORK_GRAPH_QUERY_NOT_FOUND: "TEAMWORK_GRAPH_QUERY_NOT_FOUND",
  TEAMWORK_GRAPH_QUERY_FAILED: "TEAMWORK_GRAPH_QUERY_FAILED",
  GRAPH_EXECUTION_ERROR: "GRAPH_EXECUTION_ERROR",
  QUERY_TIMEOUT: "QUERY_TIMEOUT",
  CANARY_EXISTENCE_UNVERIFIED: "CANARY_EXISTENCE_UNVERIFIED",
  POSITIVE_CONTROL_MISSING: "POSITIVE_CONTROL_MISSING",
  SYNC_FRESHNESS_UNVERIFIED: "SYNC_FRESHNESS_UNVERIFIED",
  UNEXPECTED_DOCUMENT_ACCESS: "UNEXPECTED_DOCUMENT_ACCESS",
  EXPECTED_DOCUMENT_NOT_VISIBLE: "EXPECTED_DOCUMENT_NOT_VISIBLE",
  INVALID_INPUT: "INVALID_INPUT",
  CONFLICT_DUPLICATE: "CONFLICT_DUPLICATE",
  INTERNAL_ERROR: "INTERNAL_ERROR",
} as const;

export type ErrorCodeValue = (typeof ErrorCode)[keyof typeof ErrorCode];

export const ReasonCode = {
  EXPECTED_VISIBILITY_MATCH: "EXPECTED_VISIBILITY_MATCH",
  UNEXPECTED_DOCUMENT_ACCESS: "UNEXPECTED_DOCUMENT_ACCESS",
  EXPECTED_DOCUMENT_NOT_VISIBLE: "EXPECTED_DOCUMENT_NOT_VISIBLE",
  QUERY_FAILED: "QUERY_FAILED",
  GRAPH_EXECUTION_ERROR: "GRAPH_EXECUTION_ERROR",
  POSITIVE_CONTROL_MISSING: "POSITIVE_CONTROL_MISSING",
  FRESHNESS_OR_EXISTENCE_UNVERIFIED: "FRESHNESS_OR_EXISTENCE_UNVERIFIED",
} as const;

export type ReasonCodeValue = (typeof ReasonCode)[keyof typeof ReasonCode];

export interface ErrorMetadata {
  userMessage: string;
  retryable: boolean;
}

export const ERROR_CATALOG: Record<ErrorCodeValue, ErrorMetadata> = {
  AUTHENTICATION_REQUIRED: {
    userMessage: "Sign in with your Atlassian account to access ContextFence.",
    retryable: false,
  },
  NOT_ASSIGNED_TO_CAMPAIGN: {
    userMessage:
      "Your signed-in account is not assigned as an active participant in this campaign.",
    retryable: false,
  },
  FORBIDDEN_ADMIN_ONLY: {
    userMessage: "Only an authorized campaign administrator can perform this action.",
    retryable: false,
  },
  CAMPAIGN_NOT_FOUND: {
    userMessage: "The requested campaign could not be found in this workspace.",
    retryable: false,
  },
  CANARY_NOT_REGISTERED: {
    userMessage: "The referenced canary document is not registered in this campaign.",
    retryable: false,
  },
  PARTICIPANT_NOT_FOUND: {
    userMessage: "The requested participant could not be found in this campaign.",
    retryable: false,
  },
  CYCLE_NOT_FOUND: {
    userMessage: "The requested test cycle could not be found in this workspace.",
    retryable: false,
  },
  RUN_NOT_FOUND: {
    userMessage: "The requested test run could not be found in this workspace.",
    retryable: false,
  },
  TENANT_SCOPE_VIOLATION: {
    userMessage:
      "Access denied because the target record belongs to a different tenant or campaign.",
    retryable: false,
  },
  FORGE_SCOPE_MISSING: {
    userMessage: "Required Atlassian Forge or Teamwork Graph scopes have not been approved yet.",
    retryable: false,
  },
  TEAMWORK_GRAPH_FEATURE_UNAVAILABLE: {
    userMessage: "Teamwork Graph is unavailable for this site or installation.",
    retryable: true,
  },
  TEAMWORK_GRAPH_QUERY_NOT_FOUND: {
    userMessage: "The configured Teamwork Graph query key is not registered or unavailable.",
    retryable: false,
  },
  TEAMWORK_GRAPH_QUERY_FAILED: {
    userMessage: "The Teamwork Graph request failed before completing safely.",
    retryable: true,
  },
  GRAPH_EXECUTION_ERROR: {
    userMessage: "Teamwork Graph returned GraphQL execution errors; result marked INCONCLUSIVE.",
    retryable: true,
  },
  QUERY_TIMEOUT: {
    userMessage: "The Teamwork Graph request timed out; result marked INCONCLUSIVE.",
    retryable: true,
  },
  CANARY_EXISTENCE_UNVERIFIED: {
    userMessage:
      "Canary indexing or object existence could not be confirmed; result marked INCONCLUSIVE.",
    retryable: false,
  },
  POSITIVE_CONTROL_MISSING: {
    userMessage:
      "The shared positive-control canary was not returned; absent rows cannot be trusted.",
    retryable: true,
  },
  SYNC_FRESHNESS_UNVERIFIED: {
    userMessage:
      "Connector synchronization freshness is unverified or stale; confirm sync checkpoint first.",
    retryable: false,
  },
  UNEXPECTED_DOCUMENT_ACCESS: {
    userMessage: "Restricted canary document appeared when expected to remain hidden.",
    retryable: false,
  },
  EXPECTED_DOCUMENT_NOT_VISIBLE: {
    userMessage:
      "Expected canary document was not visible despite verified positive control and sync state.",
    retryable: true,
  },
  INVALID_INPUT: {
    userMessage: "One or more submitted fields are invalid. Review inline details and try again.",
    retryable: false,
  },
  CONFLICT_DUPLICATE: {
    userMessage: "A duplicate record already exists for this campaign or tenant.",
    retryable: false,
  },
  INTERNAL_ERROR: {
    userMessage: "An unexpected internal error occurred. Please retry.",
    retryable: true,
  },
};

export interface SafeErrorPayload {
  code: ErrorCodeValue;
  message: string;
  retryable: boolean;
}

export class ContextFenceError extends Error {
  readonly code: ErrorCodeValue;
  readonly retryable: boolean;
  readonly safeMessage: string;

  constructor(code: ErrorCodeValue, customSafeMessage?: string, cause?: unknown) {
    const meta = ERROR_CATALOG[code];
    const safeMessage = customSafeMessage ?? meta.userMessage;
    super(safeMessage, cause !== undefined ? { cause } : undefined);
    this.name = "ContextFenceError";
    this.code = code;
    this.retryable = meta.retryable;
    this.safeMessage = safeMessage;
  }
}

export function toSafeErrorPayload(error: unknown): SafeErrorPayload {
  if (error instanceof ContextFenceError) {
    return {
      code: error.code,
      message: error.safeMessage,
      retryable: error.retryable,
    };
  }

  if (error instanceof InputValidationError) {
    return {
      code: ErrorCode.INVALID_INPUT,
      message: error.message,
      retryable: false,
    };
  }

  return {
    code: ErrorCode.INTERNAL_ERROR,
    message: ERROR_CATALOG.INTERNAL_ERROR.userMessage,
    retryable: true,
  };
}
