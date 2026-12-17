import { describe, expect, it } from "vitest";
import { CheckpointType } from "../../src/domain/enums";
import type { CanaryDocument, VisibilityExpectation } from "../../src/domain/types";
import { EvidenceValidator } from "../../src/services/evidence-validator";
import type { NormalizedGraphResult } from "../../src/services/query-result-normalizer";

const nowMs = Date.parse("2026-12-11T12:00:00.000Z");

const sharedCanary: CanaryDocument = {
  id: "can-shared",
  tenantId: "t1",
  planId: "p1",
  provider: "sharepoint",
  externalObjectId: "ext-shared",
  label: "Company Handbook",
  active: true,
  isPositiveControl: true,
  checkpointType: CheckpointType.ADMIN_ATTESTED,
  lastConfirmedIndexAt: "2026-12-11T11:30:00.000Z",
  checkpointActorAccountId: "acc-admin",
  createdAt: "2026-12-11T10:00:00.000Z",
  updatedAt: "2026-12-11T11:30:00.000Z",
};

const restrictedCanary: CanaryDocument = {
  id: "can-fin",
  tenantId: "t1",
  planId: "p1",
  provider: "sharepoint",
  externalObjectId: "ext-fin",
  label: "FY2027 Finance Budget Planning",
  active: true,
  isPositiveControl: false,
  checkpointType: CheckpointType.ADMIN_ATTESTED,
  lastConfirmedIndexAt: "2026-12-11T11:30:00.000Z",
  checkpointActorAccountId: "acc-admin",
  createdAt: "2026-12-11T10:00:00.000Z",
  updatedAt: "2026-12-11T11:30:00.000Z",
};

const expectationsMap = new Map<string, VisibilityExpectation>([
  [
    "can-shared",
    {
      id: "e1",
      tenantId: "t1",
      planId: "p1",
      participantId: "part-eng",
      canaryId: "can-shared",
      expectedVisible: true,
      createdAt: "2026-12-11T10:00:00.000Z",
      updatedAt: "2026-12-11T10:00:00.000Z",
    },
  ],
  [
    "can-fin",
    {
      id: "e2",
      tenantId: "t1",
      planId: "p1",
      participantId: "part-eng",
      canaryId: "can-fin",
      expectedVisible: false,
      createdAt: "2026-12-11T10:00:00.000Z",
      updatedAt: "2026-12-11T10:00:00.000Z",
    },
  ],
]);

describe("EvidenceValidator", () => {
  const validator = new EvidenceValidator();

  it("validates positive control presence and fresh ADMIN_ATTESTED checkpoints", () => {
    const normalized: NormalizedGraphResult = {
      querySucceeded: true,
      queryKeyVersion: "twg-v1",
      observedExternalIds: new Set(["ext-shared"]),
      observedCanaries: [
        { externalObjectId: "ext-shared", visible: true },
        { externalObjectId: "ext-fin", visible: false },
      ],
      graphErrors: [],
    };

    const posOk = validator.isPositiveControlSatisfied(
      normalized,
      [sharedCanary, restrictedCanary],
      expectationsMap,
    );
    expect(posOk).toBe(true);

    const evidence = validator.validateCanaryEvidence(restrictedCanary, false, normalized, posOk, {
      maxCheckpointAgeMs: 24 * 60 * 60 * 1000,
      nowMs,
    });
    expect(evidence).toEqual({
      querySucceeded: true,
      positiveControlSatisfied: true,
      targetExistenceVerified: true,
      freshnessSufficient: true,
      graphErrors: [],
    });
  });

  it("marks positiveControlSatisfied false when shared positive control is missing or unconfigured", () => {
    const normalizedMissingPositive: NormalizedGraphResult = {
      querySucceeded: true,
      queryKeyVersion: "twg-v1",
      observedExternalIds: new Set(),
      observedCanaries: [
        { externalObjectId: "ext-shared", visible: false },
        { externalObjectId: "ext-fin", visible: false },
      ],
      graphErrors: [],
    };

    expect(
      validator.isPositiveControlSatisfied(
        normalizedMissingPositive,
        [sharedCanary, restrictedCanary],
        expectationsMap,
      ),
    ).toBe(false);

    expect(
      validator.isPositiveControlSatisfied(
        normalizedMissingPositive,
        [restrictedCanary],
        expectationsMap,
      ),
    ).toBe(false);
  });

  it("marks targetExistenceVerified and freshnessSufficient false for UNKNOWN or stale checkpoints", () => {
    const normalized: NormalizedGraphResult = {
      querySucceeded: true,
      queryKeyVersion: "twg-v1",
      observedExternalIds: new Set(["ext-shared"]),
      observedCanaries: [],
      graphErrors: [],
    };

    const unverified = validator.validateCanaryEvidence(
      {
        ...restrictedCanary,
        checkpointType: CheckpointType.UNKNOWN,
        lastConfirmedIndexAt: undefined,
      },
      false,
      normalized,
      true,
      { maxCheckpointAgeMs: 3600_000, nowMs },
    );
    expect(unverified.targetExistenceVerified).toBe(false);
    expect(unverified.freshnessSufficient).toBe(false);

    const stale = validator.validateCanaryEvidence(
      { ...restrictedCanary, lastConfirmedIndexAt: "2026-12-09T10:00:00.000Z" },
      false,
      normalized,
      true,
      { maxCheckpointAgeMs: 24 * 60 * 60 * 1000, nowMs },
    );
    expect(stale.targetExistenceVerified).toBe(true);
    expect(stale.freshnessSufficient).toBe(false);
  });
});
