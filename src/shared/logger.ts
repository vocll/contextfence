export type LogLevel = "info" | "warn" | "error";

const REDACTED_KEYS = new Set([
  "token",
  "accesstoken",
  "refreshtoken",
  "password",
  "secret",
  "authorization",
  "cookie",
  "body",
  "documentbody",
  "rawpayload",
  "externalobjectid",
]);

function redactValue(key: string, value: unknown): unknown {
  if (REDACTED_KEYS.has(key.toLowerCase())) {
    return "[REDACTED]";
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue("", item));
  }
  if (typeof value === "object" && value !== null) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = redactValue(k, v);
    }
    return out;
  }
  return value;
}

export function logEvent(level: LogLevel, message: string, meta?: Record<string, unknown>): void {
  const safeMeta = meta ? (redactValue("", meta) as Record<string, unknown>) : undefined;
  const entry = JSON.stringify({
    level,
    message,
    ...(safeMeta ? { meta: safeMeta } : {}),
  });

  if (level === "error") {
    console.error(entry);
  } else if (level === "warn") {
    console.warn(entry);
  } else {
    console.info(entry);
  }
}
