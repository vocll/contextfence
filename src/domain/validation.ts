export interface ValidationIssue {
  field: string;
  message: string;
}

export class InputValidationError extends Error {
  readonly code = "INVALID_INPUT";
  readonly issues: ValidationIssue[];

  constructor(message: string, issues: ValidationIssue[] = []) {
    super(message);
    this.name = "InputValidationError";
    this.issues = issues;
  }
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function assertPlainObject(value: unknown, field = "payload"): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new InputValidationError(`${field} must be a JSON object`, [
      { field, message: "Expected an object" },
    ]);
  }
  return value as Record<string, unknown>;
}

export function parseRequiredString(
  raw: unknown,
  field: string,
  options: { minLength?: number; maxLength?: number } = {},
): string {
  const minLength = options.minLength ?? 1;
  const maxLength = options.maxLength ?? 255;

  if (typeof raw !== "string") {
    throw new InputValidationError(`${field} must be a string`, [
      { field, message: "Must be a string" },
    ]);
  }

  const trimmed = raw.trim();
  if (trimmed.length < minLength) {
    throw new InputValidationError(`${field} is required`, [
      { field, message: `Must be at least ${minLength} character(s)` },
    ]);
  }

  if (trimmed.length > maxLength) {
    throw new InputValidationError(`${field} exceeds maximum length of ${maxLength}`, [
      { field, message: `Must be at most ${maxLength} characters` },
    ]);
  }

  return trimmed;
}

export function parseOptionalString(
  raw: unknown,
  field: string,
  options: { maxLength?: number } = {},
): string | undefined {
  if (raw === undefined || raw === null) {
    return undefined;
  }
  if (typeof raw !== "string") {
    throw new InputValidationError(`${field} must be a string`, [
      { field, message: "Must be a string" },
    ]);
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  const maxLength = options.maxLength ?? 512;
  if (trimmed.length > maxLength) {
    throw new InputValidationError(`${field} exceeds maximum length of ${maxLength}`, [
      { field, message: `Must be at most ${maxLength} characters` },
    ]);
  }
  return trimmed;
}

export function parseUuid(raw: unknown, field: string): string {
  const value = parseRequiredString(raw, field, { minLength: 36, maxLength: 36 });
  if (!UUID_REGEX.test(value)) {
    throw new InputValidationError(`${field} must be a valid UUID`, [
      { field, message: "Invalid identifier format" },
    ]);
  }
  return value;
}

export function parseBoolean(raw: unknown, field: string): boolean {
  if (typeof raw !== "boolean") {
    throw new InputValidationError(`${field} must be a boolean`, [
      { field, message: "Expected true or false" },
    ]);
  }
  return raw;
}

export function parseSafeHttpUrl(raw: unknown, field: string): string | undefined {
  const value = parseOptionalString(raw, field, { maxLength: 1024 });
  if (!value) {
    return undefined;
  }

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new InputValidationError(`${field} must be a valid URL`, [
      { field, message: "Invalid URL format" },
    ]);
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new InputValidationError(`${field} must use http or https`, [
      { field, message: "Only http/https URLs are permitted" },
    ]);
  }

  return parsed.toString();
}

export function parseIsoTimestamp(raw: unknown, field: string): string {
  const value = parseRequiredString(raw, field, { minLength: 10, maxLength: 64 });
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) {
    throw new InputValidationError(`${field} must be a valid ISO timestamp`, [
      { field, message: "Invalid ISO-8601 date/time" },
    ]);
  }
  return new Date(parsed).toISOString();
}

/**
 * Masks an external document identifier so UI tables never leak unnecessary full external identifiers.
 */
export function maskExternalObjectId(externalObjectId: string): string {
  const trimmed = externalObjectId.trim();
  if (trimmed.length <= 12) {
    return trimmed;
  }
  return `${trimmed.slice(0, 6)}…${trimmed.slice(-4)}`;
}
