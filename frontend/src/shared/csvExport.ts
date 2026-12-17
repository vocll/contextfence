import type { RunEvidenceView } from "../types/api";

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function escapeCsvCell(raw: string | boolean | null | undefined): string {
  const stringified = raw === null || raw === undefined ? "" : String(raw);
  const safe = FORMULA_PREFIX.test(stringified) ? `'${stringified}` : stringified;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

const METADATA_CSV_HEADERS = [
  "campaignId",
  "cycleId",
  "runId",
  "participantLabel",
  "authenticatedAccountId",
  "queryKeyVersion",
  "requestTime",
  "runStatus",
  "positiveControlSatisfied",
  "errorCode",
  "canaryId",
  "canaryLabel",
  "expectedVisible",
  "observedVisible",
  "outcome",
  "reasonCode",
] as const;

export function buildRunMetadataCsv(campaignId: string, runs: readonly RunEvidenceView[]): string {
  const rows: string[] = [METADATA_CSV_HEADERS.join(",")];

  for (const run of runs) {
    if (run.results.length === 0) {
      rows.push(
        [
          campaignId,
          run.cycleId,
          run.runId,
          run.participantLabel,
          run.authenticatedAccountId,
          run.queryKeyVersion,
          run.requestTime,
          run.status,
          run.positiveControlSatisfied,
          run.errorCode ?? "",
          "",
          "",
          "",
          "",
          "",
          "",
        ]
          .map(escapeCsvCell)
          .join(","),
      );
      continue;
    }

    for (const item of run.results) {
      rows.push(
        [
          campaignId,
          run.cycleId,
          run.runId,
          run.participantLabel,
          run.authenticatedAccountId,
          run.queryKeyVersion,
          run.requestTime,
          run.status,
          run.positiveControlSatisfied,
          run.errorCode ?? "",
          item.canaryId,
          item.label,
          item.expectedVisible,
          item.observedVisible === null ? "UNKNOWN" : item.observedVisible,
          item.outcome,
          item.reasonCode,
        ]
          .map(escapeCsvCell)
          .join(","),
      );
    }
  }

  return rows.join("\r\n");
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
