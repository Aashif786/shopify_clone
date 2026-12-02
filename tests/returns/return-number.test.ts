import { describe, expect, it } from "vitest";
import { generateReturnNumber } from "../../modules/returns/src/application/return-service.js";

describe("generateReturnNumber", () => {
  it("uses the RET-<time>-<6 char random> format", () => {
    expect(generateReturnNumber()).toMatch(/^RET-[0-9A-Z]+-[0-9A-Z]{6}$/);
  });

  it("does not collide across a burst generated in the same millisecond", () => {
    const numbers = new Set(Array.from({ length: 5000 }, () => generateReturnNumber()));
    expect(numbers.size).toBe(5000);
  });
});
