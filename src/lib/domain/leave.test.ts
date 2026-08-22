import { describe, expect, it } from "vitest";
import {
  assertNoOverlap,
  assertSufficientAllocation,
  assertValidRange,
  countLeaveDays,
  eachLeaveDay,
  isWeekend,
  LeaveValidationError,
  labelForStatus,
  rangesOverlap,
} from "./leave";

// 2026-08-24 is a Monday; 2026-08-29/30 is the Sat/Sun pair.
describe("countLeaveDays", () => {
  it("counts a simple Mon-Wed range", () => {
    expect(countLeaveDays("2026-08-24", "2026-08-26")).toBe(3);
  });

  it("excludes weekends", () => {
    // Fri 28th through Mon 31st -> Fri + Mon only.
    expect(countLeaveDays("2026-08-28", "2026-08-31")).toBe(2);
  });

  it("excludes public holidays that fall on a weekday", () => {
    // Fri 2026-08-28 is seeded as Rakhi.
    expect(countLeaveDays("2026-08-28", "2026-08-31", [{ date: "2026-08-28" }])).toBe(1);
  });

  it("ignores a holiday that lands on a weekend (already not counted)", () => {
    expect(countLeaveDays("2026-08-24", "2026-08-26", [{ date: "2026-08-29" }])).toBe(3);
  });

  it("counts a single weekday as one day", () => {
    expect(countLeaveDays("2026-08-24", "2026-08-24")).toBe(1);
  });

  it("returns 0 for a weekend-only range", () => {
    expect(countLeaveDays("2026-08-29", "2026-08-30")).toBe(0);
  });

  it("returns 0 when the range is inverted", () => {
    expect(countLeaveDays("2026-08-26", "2026-08-24")).toBe(0);
  });
});

describe("isWeekend", () => {
  it("detects Saturday and Sunday", () => {
    expect(isWeekend("2026-08-29")).toBe(true);
    expect(isWeekend("2026-08-30")).toBe(true);
  });
  it("treats Monday as a working day", () => {
    expect(isWeekend("2026-08-24")).toBe(false);
  });
});

describe("eachLeaveDay", () => {
  it("returns exactly the days countLeaveDays counts", () => {
    const days = eachLeaveDay("2026-08-28", "2026-08-31");
    expect(days).toHaveLength(countLeaveDays("2026-08-28", "2026-08-31"));
    expect(days.map((d) => d.toISOString().slice(0, 10))).toEqual([
      "2026-08-28",
      "2026-08-31",
    ]);
  });
});

describe("rangesOverlap / assertNoOverlap", () => {
  it("detects a partial overlap", () => {
    expect(
      rangesOverlap(
        { startDate: "2026-08-24", endDate: "2026-08-26" },
        { startDate: "2026-08-25", endDate: "2026-08-27" }
      )
    ).toBe(true);
  });

  it("treats touching-but-not-overlapping ranges as separate", () => {
    expect(
      rangesOverlap(
        { startDate: "2026-08-24", endDate: "2026-08-25" },
        { startDate: "2026-08-26", endDate: "2026-08-27" }
      )
    ).toBe(false);
  });

  it("throws when the candidate overlaps an existing request", () => {
    expect(() =>
      assertNoOverlap({ startDate: "2026-08-24", endDate: "2026-08-26" }, [
        { startDate: "2026-08-26", endDate: "2026-08-28" },
      ])
    ).toThrow(LeaveValidationError);
  });

  it("passes when there is no overlap", () => {
    expect(() =>
      assertNoOverlap({ startDate: "2026-08-24", endDate: "2026-08-25" }, [
        { startDate: "2026-09-01", endDate: "2026-09-02" },
      ])
    ).not.toThrow();
  });
});

describe("assertSufficientAllocation", () => {
  it("allows a request within the remaining balance", () => {
    expect(() =>
      assertSufficientAllocation("PAID", 2, { allocatedDays: 24, usedDays: 20 })
    ).not.toThrow();
  });

  it("rejects a request beyond the remaining balance", () => {
    expect(() =>
      assertSufficientAllocation("PAID", 5, { allocatedDays: 24, usedDays: 20 })
    ).toThrow(LeaveValidationError);
  });

  it("lets UNPAID bypass the balance check entirely", () => {
    expect(() =>
      assertSufficientAllocation("UNPAID", 99, { allocatedDays: 0, usedDays: 0 })
    ).not.toThrow();
    expect(() => assertSufficientAllocation("UNPAID", 99, null)).not.toThrow();
  });

  it("rejects a paid request when no allocation row exists", () => {
    expect(() => assertSufficientAllocation("SICK", 1, null)).toThrow(
      LeaveValidationError
    );
  });
});

describe("assertValidRange", () => {
  it("rejects an inverted range", () => {
    expect(() => assertValidRange("2026-08-26", "2026-08-24")).toThrow(
      LeaveValidationError
    );
  });
  it("accepts a same-day range", () => {
    expect(() => assertValidRange("2026-08-24", "2026-08-24")).not.toThrow();
  });
});

describe("labelForStatus", () => {
  it("maps stored enums to the wireframe's vocabulary", () => {
    expect(labelForStatus("PENDING")).toBe("To Approve");
    expect(labelForStatus("APPROVED")).toBe("Validated");
    expect(labelForStatus("REJECTED")).toBe("Refused");
  });
});
