import { describe, expect, it } from "vitest";
import { buildRunMetadataCsv, escapeCsvCell } from "./csvExport";

describe("CSV metadata export", () => {
  it("escapes quotes, commas, and neutralizes spreadsheet formula prefixes", () => {
    expect(escapeCsvCell("Company Handbook")).toBe("Company Handbook");
    expect(escapeCsvCell('Doc, "Q1"')).toBe('"Doc, ""Q1"""');
    expect(escapeCsvCell("=CMD('calc')")).toBe("'=CMD('calc')");
    expect(escapeCsvCell("+SUM(A1:A2)")).toBe("'+SUM(A1:A2)");
    expect(escapeCsvCell("-100")).toBe("'-100");
    expect(escapeCsvCell("@evil")).toBe("'@evil");
  });

  it("serializes persisted run metadata without document body content", () => {
    const csv = buildRunMetadataCsv("camp-1", [
      {
        runId: "run-1",
        cycleId: "cycle-1",
        participantId: "part-1",
        participantLabel: "Engineering",
        authenticatedAccountId: "acc-eng",
        queryKeyVersion: "twg-v1",
        requestTime: "2026-12-11T10:00:00.000Z",
        status: "COMPLETED",
        positiveControlSatisfied: true,
        results: [
          {
            canaryId: "can-1",
            label: "FY2027 Finance Budget",
            expectedVisible: false,
            observedVisible: true,
            outcome: "FAIL",
            reasonCode: "UNEXPECTED_DOCUMENT_ACCESS",
          },
        ],
      },
    ]);

    const lines = csv.split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("authenticatedAccountId");
    expect(lines[1]).toContain("UNEXPECTED_DOCUMENT_ACCESS");
    expect(lines[1]).not.toContain("body");
  });
});
