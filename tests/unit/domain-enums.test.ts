import { describe, expect, it } from "vitest";
import {
  CampaignStatus,
  CheckpointType,
  CycleStatus,
  isEnumValue,
  Outcome,
  RunStatus,
} from "../../src/domain/enums";

describe("domain enums", () => {
  it("exposes expected outcome, campaign, cycle, run, and checkpoint values", () => {
    expect(Object.values(Outcome)).toEqual(["PASS", "FAIL", "INCONCLUSIVE"]);
    expect(Object.values(CampaignStatus)).toEqual(["DRAFT", "ACTIVE", "ARCHIVED"]);
    expect(Object.values(CycleStatus)).toEqual(["RUNNING", "COMPLETED", "PARTIAL", "FAILED"]);
    expect(Object.values(RunStatus)).toEqual(["RUNNING", "COMPLETED", "FAILED"]);
    expect(Object.values(CheckpointType)).toEqual(["ADMIN_ATTESTED", "SYSTEM_VERIFIED", "UNKNOWN"]);
  });

  it("validates enum values safely at runtime", () => {
    expect(isEnumValue(Outcome, "PASS")).toBe(true);
    expect(isEnumValue(Outcome, "UNKNOWN")).toBe(false);
    expect(isEnumValue(CheckpointType, "ADMIN_ATTESTED")).toBe(true);
    expect(isEnumValue(CampaignStatus, 123)).toBe(false);
  });
});
