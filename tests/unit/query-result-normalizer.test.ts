import { describe, expect, it } from "vitest";
import { CheckpointType } from "../../src/domain/enums";
import { ErrorCode } from "../../src/domain/errors";
import type { CanaryDocument } from "../../src/domain/types";
import { QueryResultNormalizer } from "../../src/services/query-result-normalizer";

const canaries: CanaryDocument[] = [
  {
    id: "c1",
    tenantId: "t1",
    planId: "p1",
    provider: "sharepoint",
    externalObjectId: "ext-shared-01",
    label: "Company Handbook",
    active: true,
    isPositiveControl: true,
    checkpointType: CheckpointType.ADMIN_ATTESTED,
    lastConfirmedIndexAt: "2026-12-11T10:00:00.000Z",
    createdAt: "2026-12-11T09:00:00.000Z",
    updatedAt: "2026-12-11T10:00:00.000Z",
  },
  {
    id: "c2",
    tenantId: "t1",
    planId: "p1",
    provider: "sharepoint",
    externalObjectId: "ext-fin-01",
    label: "FY2027 Finance Budget Planning",
    active: true,
    isPositiveControl: false,
    checkpointType: CheckpointType.ADMIN_ATTESTED,
    lastConfirmedIndexAt: "2026-12-11T10:00:00.000Z",
    createdAt: "2026-12-11T09:00:00.000Z",
    updatedAt: "2026-12-11T10:00:00.000Z",
  },
  {
    id: "c3-inactive",
    tenantId: "t1",
    planId: "p1",
    provider: "sharepoint",
    externalObjectId: "ext-retired-01",
    label: "Retired Doc",
    active: false,
    checkpointType: CheckpointType.UNKNOWN,
    createdAt: "2026-12-11T09:00:00.000Z",
    updatedAt: "2026-12-11T10:00:00.000Z",
  },
];

describe("QueryResultNormalizer", () => {
  const normalizer = new QueryResultNormalizer();

  it("deduplicates registered IDs and ignores unregistered or inactive objects", () => {
    const normalized = normalizer.normalize(
      {
        querySucceeded: true,
        queryKeyVersion: "twg-v1",
        graphErrors: [],
        data: {
          externalDocuments: {
            edges: [
              { node: { externalObjectId: "ext-shared-01", title: "ignored body/title" } },
              { node: { externalId: "ext-shared-01" } },
              { node: { id: "ext-unregistered-doc" } },
              { node: { id: "ext-retired-01" } },
            ],
          },
        },
      },
      canaries,
    );

    expect(normalized.querySucceeded).toBe(true);
    expect(Array.from(normalized.observedExternalIds)).toEqual(["ext-shared-01"]);
    expect(normalized.observedCanaries).toEqual([
      { externalObjectId: "ext-shared-01", visible: true },
      { externalObjectId: "ext-fin-01", visible: false },
    ]);
  });

  it("preserves GraphQL errors and never turns partial data with errors into valid visibility", () => {
    const normalized = normalizer.normalize(
      {
        querySucceeded: true,
        queryKeyVersion: "twg-v1",
        graphErrors: [{ message: "Partial field failure" }],
        errorCode: ErrorCode.GRAPH_EXECUTION_ERROR,
        data: {
          items: [{ id: "ext-shared-01" }],
        },
      },
      canaries,
    );

    expect(normalized.querySucceeded).toBe(false);
    expect(normalized.graphErrors).toEqual(["Partial field failure"]);
    expect(normalized.observedExternalIds.size).toBe(0);
    expect(normalized.errorCode).toBe(ErrorCode.GRAPH_EXECUTION_ERROR);
  });

  it("never treats ObjectResult wrapper id as visible when data is null", () => {
    const normalized = normalizer.normalize(
      {
        querySucceeded: true,
        queryKeyVersion: "curated:objects@2026-12-13",
        graphErrors: [],
        data: {
          objects: [
            {
              id: "ext-shared-01",
              data: { __typename: "ExternalDocument", id: "ext-shared-01" },
            },
            {
              id: "ext-fin-01",
              data: null,
            },
          ],
        },
      },
      canaries,
    );

    expect(normalized.querySucceeded).toBe(true);
    expect(Array.from(normalized.observedExternalIds)).toEqual(["ext-shared-01"]);
    expect(normalized.observedCanaries).toEqual([
      { externalObjectId: "ext-shared-01", visible: true },
      { externalObjectId: "ext-fin-01", visible: false },
    ]);
  });
});
