import { describe, expect, it } from "vitest";
import { buildLoginId } from "./loginId";

describe("buildLoginId", () => {
  it("builds OI + first two letters of first/last name + year + 4-digit serial", () => {
    expect(buildLoginId("OI", "John", "Doe", 2022, 1)).toBe("OIJODO20220001");
  });

  it("pads short names and zero-pads the serial", () => {
    expect(buildLoginId("OI", "Al", "Wu", 2026, 7)).toBe("OIALWU20260007");
  });

  it("uppercases and strips non-letters from names", () => {
    expect(buildLoginId("OI", "an-ne", "o'brien", 2026, 12)).toBe("OIANOB20260012");
  });
});
