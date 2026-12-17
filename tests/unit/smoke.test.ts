import { describe, expect, it } from "vitest";

describe("ContextFence workspace bootstrap", () => {
  it("runs unit tests in Node environment", () => {
    expect(typeof process.version).toBe("string");
    expect(process.version.startsWith("v")).toBe(true);
  });
});
