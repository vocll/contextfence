/**
 * Returns the current UTC timestamp in strict ISO-8601 format.
 */
export function nowUtcIso(): string {
  return new Date().toISOString();
}

/**
 * Formats an ISO-8601 timestamp into MySQL/Forge SQL DATETIME(3) UTC format: YYYY-MM-DD HH:MM:SS.sss
 */
export function toSqlDateTime(isoTimestamp: string): string {
  const parsed = Date.parse(isoTimestamp);
  if (Number.isNaN(parsed)) {
    throw new Error(`Invalid ISO timestamp provided to toSqlDateTime: ${isoTimestamp}`);
  }
  const iso = new Date(parsed).toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 23)}`;
}

/**
 * Normalizes a Forge SQL DATETIME(3) or Date value back into a UTC ISO-8601 string.
 */
export function fromSqlDateTime(value: unknown): string {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value !== "string") {
    throw new Error(`Expected SQL datetime string or Date, got ${typeof value}`);
  }
  const trimmed = value.trim();
  if (trimmed.includes("T")) {
    const parsed = Date.parse(trimmed);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed).toISOString();
    }
  }
  // MySQL DATETIME(3) string without timezone suffix represents UTC.
  const normalized = trimmed.replace(" ", "T");
  const withZone = normalized.endsWith("Z") ? normalized : `${normalized}Z`;
  const parsed = Date.parse(withZone);
  if (Number.isNaN(parsed)) {
    throw new Error(`Unrecognized SQL datetime format: ${value}`);
  }
  return new Date(parsed).toISOString();
}
