import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const PLACEHOLDER_REGEX = /<[^>\n]+>/;
const FORBIDDEN_KEYS = new Set([
  "cycles",
  "runs",
  "results",
  "test_cycle",
  "test_run",
  "test_result",
  "history",
]);

function checkNonEmptyString(value, field, errors) {
  if (typeof value !== "string" || value.trim().length === 0) {
    errors.push(`${field} must be a non-empty string.`);
    return "";
  }
  const trimmed = value.trim();
  if (
    PLACEHOLDER_REGEX.test(trimmed) ||
    trimmed.toUpperCase().includes("REPLACE_ME") ||
    trimmed.toUpperCase().startsWith("YOUR_")
  ) {
    errors.push(`${field} still contains an unresolved placeholder value ("${trimmed}").`);
  }
  return trimmed;
}

export function validateDemoSeedObject(raw) {
  const errors = [];

  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { valid: false, errors: ["Seed root must be a JSON object."] };
  }

  for (const key of Object.keys(raw)) {
    if (FORBIDDEN_KEYS.has(key)) {
      errors.push(`Forbidden synthetic execution field "${key}" detected in seed file.`);
    }
  }

  const campaignName = checkNonEmptyString(raw.campaign?.name, "campaign.name", errors);
  if (campaignName.length > 160) {
    errors.push("campaign.name exceeds 160 characters.");
  }

  const accountIds = new Set();
  if (!Array.isArray(raw.participants) || raw.participants.length === 0) {
    errors.push("participants must be a non-empty array.");
  } else {
    raw.participants.forEach((participant, idx) => {
      const accountId = checkNonEmptyString(
        participant?.accountId,
        `participants[${idx}].accountId`,
        errors,
      );
      if (accountId && accountIds.has(accountId)) {
        errors.push(`Duplicate participant accountId "${accountId}".`);
      }
      if (accountId) {
        accountIds.add(accountId);
      }
      checkNonEmptyString(participant?.displayLabel, `participants[${idx}].displayLabel`, errors);
      checkNonEmptyString(participant?.roleLabel, `participants[${idx}].roleLabel`, errors);
    });
  }

  const canaryKeys = new Set();
  const externalKeys = new Set();
  if (!Array.isArray(raw.canaries) || raw.canaries.length === 0) {
    errors.push("canaries must be a non-empty array.");
  } else {
    raw.canaries.forEach((canary, idx) => {
      const id = checkNonEmptyString(canary?.id, `canaries[${idx}].id`, errors);
      if (id && canaryKeys.has(id)) {
        errors.push(`Duplicate canary id "${id}".`);
      }
      if (id) {
        canaryKeys.add(id);
      }
      checkNonEmptyString(canary?.label, `canaries[${idx}].label`, errors);
      const provider = checkNonEmptyString(canary?.provider, `canaries[${idx}].provider`, errors);
      const externalId = checkNonEmptyString(
        canary?.externalObjectId,
        `canaries[${idx}].externalObjectId`,
        errors,
      );
      if (provider && externalId) {
        const combo = `${provider}::${externalId}`;
        if (externalKeys.has(combo)) {
          errors.push(`Duplicate provider + externalObjectId "${combo}".`);
        }
        externalKeys.add(combo);
      }
      if (
        canary?.sourceUrl !== undefined &&
        canary?.sourceUrl !== null &&
        canary.sourceUrl !== ""
      ) {
        const urlStr = checkNonEmptyString(canary.sourceUrl, `canaries[${idx}].sourceUrl`, errors);
        if (urlStr && !/^https?:\/\//i.test(urlStr)) {
          errors.push(`canaries[${idx}].sourceUrl must use http:// or https://.`);
        }
      }
    });
  }

  const pairKeys = new Set();
  if (!Array.isArray(raw.expectations)) {
    errors.push("expectations must be an array.");
  } else {
    raw.expectations.forEach((entry, idx) => {
      if (!Array.isArray(entry) || entry.length !== 3) {
        errors.push(`expectations[${idx}] must be [canaryKey, accountId, expectedVisible].`);
        return;
      }
      const canaryKey = checkNonEmptyString(entry[0], `expectations[${idx}][0]`, errors);
      const accountId = checkNonEmptyString(entry[1], `expectations[${idx}][1]`, errors);
      if (typeof entry[2] !== "boolean") {
        errors.push(`expectations[${idx}][2] must be a boolean (true or false).`);
      }
      if (canaryKey && !canaryKeys.has(canaryKey)) {
        errors.push(`expectations[${idx}] references unknown canary "${canaryKey}".`);
      }
      if (accountId && !accountIds.has(accountId)) {
        errors.push(`expectations[${idx}] references unknown participant "${accountId}".`);
      }
      if (canaryKey && accountId) {
        const pair = `${canaryKey}::${accountId}`;
        if (pairKeys.has(pair)) {
          errors.push(`Duplicate matrix expectation "${pair}".`);
        }
        pairKeys.add(pair);
      }
    });

    const expectedTotal = accountIds.size * canaryKeys.size;
    if (expectedTotal > 0 && pairKeys.size !== expectedTotal) {
      errors.push(
        `Matrix is incomplete: expected ${expectedTotal} explicit pairs, found ${pairKeys.size}.`,
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function validateDemoSeedFile(filePath = resolve(process.cwd(), ".demo-seed.local.json")) {
  if (!existsSync(filePath)) {
    return {
      valid: false,
      errors: [
        `Seed file not found at ${filePath}. Copy .demo-seed.example.json and fill real IDs.`,
      ],
    };
  }

  let parsed;
  try {
    parsed = JSON.parse(readFileSync(filePath, "utf8"));
  } catch (err) {
    return {
      valid: false,
      errors: [`Invalid JSON in ${filePath}: ${err instanceof Error ? err.message : String(err)}`],
    };
  }

  return validateDemoSeedObject(parsed);
}

const isCliEntry =
  process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isCliEntry) {
  const customArgIndex = process.argv.indexOf("--file");
  const targetPath =
    customArgIndex >= 0 && process.argv[customArgIndex + 1]
      ? resolve(process.cwd(), process.argv[customArgIndex + 1])
      : resolve(process.cwd(), ".demo-seed.local.json");

  const result = validateDemoSeedFile(targetPath);
  if (!result.valid) {
    console.error("Demo seed validation failed:");
    for (const issue of result.errors) {
      console.error(` - ${issue}`);
    }
    process.exit(1);
  }

  console.info(`Demo seed configuration valid (${targetPath}). Zero synthetic execution records.`);
}
