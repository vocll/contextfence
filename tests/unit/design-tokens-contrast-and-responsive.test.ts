import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

function extractCssTokens(css: string): Record<string, string> {
  const map: Record<string, string> = {};
  const matches = css.matchAll(/(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g);
  for (const match of matches) {
    map[match[1]!] = match[2]!.toLowerCase();
  }
  return map;
}

function relativeLuminance(hex: string): number {
  const channels = hex
    .slice(1)
    .match(/../g)!
    .map((part) => {
      const value = parseInt(part, 16) / 255;
      return value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
    });
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe("Design tokens WCAG AA contrast and responsive layout verification (Task 069)", () => {
  const tokensCss = readFileSync(
    resolve(process.cwd(), "frontend", "src", "styles", "tokens.css"),
    "utf8",
  );
  const componentsCss = readFileSync(
    resolve(process.cwd(), "frontend", "src", "styles", "components.css"),
    "utf8",
  );

  it("enforces >= 4.5:1 WCAG AA contrast across all foreground/background token pairs", () => {
    const t = extractCssTokens(tokensCss);
    expect(t["--color-surface-muted"]).toBe("#eaede9");

    const textPairs: Array<[string, string, string]> = [
      ["primary-text on background", t["--color-text"]!, t["--color-background"]!],
      ["primary-text on white", t["--color-text"]!, t["--color-white"]!],
      ["primary-text on muted surface", t["--color-text"]!, t["--color-surface-muted"]!],
      ["secondary-text on white", t["--color-text-secondary"]!, t["--color-white"]!],
      ["secondary-text on background", t["--color-text-secondary"]!, t["--color-background"]!],
      ["muted-text on white", t["--color-muted"]!, t["--color-white"]!],
      ["muted-text on background", t["--color-muted"]!, t["--color-background"]!],
      ["muted-text on muted surface", t["--color-muted"]!, t["--color-surface-muted"]!],
      ["white on primary", t["--color-white"]!, t["--color-primary"]!],
      ["primary on primary-soft", t["--color-primary"]!, t["--color-primary-soft"]!],
      ["white on secondary", t["--color-white"]!, t["--color-secondary"]!],
      ["success badge", t["--color-success"]!, t["--color-success-bg"]!],
      ["warning badge", t["--color-warning"]!, t["--color-warning-bg"]!],
      ["error badge", t["--color-error"]!, t["--color-error-bg"]!],
      ["info badge", t["--color-info"]!, t["--color-info-bg"]!],
      ["white on error button", t["--color-white"]!, t["--color-error"]!],
    ];

    for (const [label, fg, bg] of textPairs) {
      const ratio = contrastRatio(fg, bg);
      expect(ratio, `${label} contrast (${ratio.toFixed(2)})`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("scopes tablet icon-only sidebar collapses away from mobile drawer labels and defines responsive rules", () => {
    expect(componentsCss).toContain("@media (max-width: 1024px)");
    expect(componentsCss).toContain("@media (max-width: 640px)");
    expect(componentsCss).toContain("@container (width < 580px)");
    expect(componentsCss).toContain(".cf-sidebar .cf-nav-label");
    expect(componentsCss).toContain(".cf-sidebar .cf-sidebar-footer");
    expect(componentsCss).toContain("pointer-events: none");
    expect(componentsCss).toContain("overflow-x: auto");
  });
});
