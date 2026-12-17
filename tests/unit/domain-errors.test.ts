import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ContextFenceError,
  ERROR_CATALOG,
  ErrorCode,
  ReasonCode,
  toSafeErrorPayload,
} from "../../src/domain/errors";
import { InputValidationError } from "../../src/domain/validation";

describe("reason and error codes", () => {
  it("contains all required Stage 3.10 error classifications in ERROR_CATALOG and frontend guidance", () => {
    const requiredCodes = Object.values(ErrorCode);
    const frontendFormat = readFileSync(
      resolve(process.cwd(), "frontend", "src", "shared", "format.ts"),
      "utf8",
    );

    for (const code of requiredCodes) {
      expect(ERROR_CATALOG[code]).toBeDefined();
      expect(ERROR_CATALOG[code].userMessage.length).toBeGreaterThan(10);
      expect(frontendFormat).toContain(`${code}:`);
    }
  });

  it("exposes PolicyEvaluator reason codes", () => {
    expect(ReasonCode.EXPECTED_VISIBILITY_MATCH).toBe("EXPECTED_VISIBILITY_MATCH");
    expect(ReasonCode.UNEXPECTED_DOCUMENT_ACCESS).toBe("UNEXPECTED_DOCUMENT_ACCESS");
    expect(ReasonCode.EXPECTED_DOCUMENT_NOT_VISIBLE).toBe("EXPECTED_DOCUMENT_NOT_VISIBLE");
    expect(ReasonCode.QUERY_FAILED).toBe("QUERY_FAILED");
    expect(ReasonCode.GRAPH_EXECUTION_ERROR).toBe("GRAPH_EXECUTION_ERROR");
    expect(ReasonCode.POSITIVE_CONTROL_MISSING).toBe("POSITIVE_CONTROL_MISSING");
    expect(ReasonCode.FRESHNESS_OR_EXISTENCE_UNVERIFIED).toBe("FRESHNESS_OR_EXISTENCE_UNVERIFIED");
  });

  it("strips raw internal error details when formatting safe payloads", () => {
    const sqlLeak = new Error("SELECT * FROM test_plan WHERE tenant_id='secret' failed at line 99");
    expect(toSafeErrorPayload(sqlLeak)).toEqual({
      code: ErrorCode.INTERNAL_ERROR,
      message: ERROR_CATALOG.INTERNAL_ERROR.userMessage,
      retryable: true,
    });

    const validationErr = new InputValidationError("name is required");
    expect(toSafeErrorPayload(validationErr)).toEqual({
      code: ErrorCode.INVALID_INPUT,
      message: "name is required",
      retryable: false,
    });

    const domainErr = new ContextFenceError(ErrorCode.TENANT_SCOPE_VIOLATION);
    expect(toSafeErrorPayload(domainErr)).toEqual({
      code: ErrorCode.TENANT_SCOPE_VIOLATION,
      message: ERROR_CATALOG.TENANT_SCOPE_VIOLATION.userMessage,
      retryable: false,
    });
  });
});
