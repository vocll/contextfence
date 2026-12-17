import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

function collectSourceFiles(dir: string): string[] {
  const entries = readdirSync(dir);
  const files: string[] = [];
  for (const entry of entries) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      files.push(...collectSourceFiles(full));
    } else if ((entry.endsWith(".ts") || entry.endsWith(".tsx")) && !entry.includes(".test.")) {
      files.push(full);
    }
  }
  return files;
}

describe("Frontend source zero-impersonation static verification (Task 062)", () => {
  it("contains no impersonation helpers and calls runMyAccessTest strictly with cycleId", () => {
    const frontendSrc = resolve(process.cwd(), "frontend", "src");
    const files = collectSourceFiles(frontendSrc);
    expect(files.length).toBeGreaterThan(10);

    for (const file of files) {
      const content = readFileSync(file, "utf8");
      expect(content).not.toMatch(/\b(impersonateUser|actAsUser|runAsParticipant|runAsAccount)\b/);
    }

    const apiFile = readFileSync(join(frontendSrc, "app", "api.ts"), "utf8");
    expect(apiFile).toMatch(/runMyAccessTest:\s*\(input:\s*\{\s*cycleId:\s*string\s*\}\)/);
    expect(apiFile).toMatch(/invokeResolver<\{\s*cycleId:\s*string\s*\}/);
  });
});
