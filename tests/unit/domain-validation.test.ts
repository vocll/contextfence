import { describe, expect, it } from "vitest";
import {
  InputValidationError,
  maskExternalObjectId,
  parseBoolean,
  parseIsoTimestamp,
  parseRequiredString,
  parseSafeHttpUrl,
  parseUuid,
} from "../../src/domain/validation";

describe("domain validation helpers", () => {
  it("trims and bounds required strings", () => {
    expect(
      parseRequiredString("  Finance Knowledge Visibility  ", "name", { maxLength: 160 }),
    ).toBe("Finance Knowledge Visibility");
    expect(() => parseRequiredString("   ", "name")).toThrow(InputValidationError);
    expect(() => parseRequiredString("abc", "name", { maxLength: 2 })).toThrow(
      InputValidationError,
    );
  });

  it("validates strict UUIDs and booleans", () => {
    const id = "550e8400-e29b-41d4-a716-446655440000";
    expect(parseUuid(id, "campaignId")).toBe(id);
    expect(() => parseUuid("not-a-uuid", "campaignId")).toThrow(InputValidationError);
    expect(parseBoolean(true, "expectedVisible")).toBe(true);
    expect(() => parseBoolean("true", "expectedVisible")).toThrow(InputValidationError);
  });

  it("rejects unsafe URL schemes and invalid timestamps", () => {
    expect(parseSafeHttpUrl("https://example.atlassian.net/doc/1", "sourceUrl")).toBe(
      "https://example.atlassian.net/doc/1",
    );
    expect(() => parseSafeHttpUrl("javascript:alert(1)", "sourceUrl")).toThrow(
      InputValidationError,
    );
    expect(parseIsoTimestamp("2026-12-11T10:00:00Z", "confirmedAt")).toBe(
      "2026-12-11T10:00:00.000Z",
    );
    expect(() => parseIsoTimestamp("invalid-date", "confirmedAt")).toThrow(InputValidationError);
  });

  it("masks long external IDs cleanly", () => {
    expect(maskExternalObjectId("short-id")).toBe("short-id");
    expect(maskExternalObjectId("ext-doc-1234567890-abcdef")).toBe("ext-do…cdef");
  });
});
