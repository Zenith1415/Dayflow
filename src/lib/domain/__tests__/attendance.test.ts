import { describe, it, expect } from "vitest";
import {
  computeHours,
  deriveStatus,
  computePayableDays,
  toISODateString,
  normalizeDate,
  isWorkingDay,
} from "../attendance";

describe("Attendance Domain Workflow Tests", () => {
  describe("computeHours", () => {
    it("returns { workHours: 0, extraHours: 0 } when checkIn or checkOut is missing", () => {
      expect(computeHours(null, "2026-08-22T17:00:00Z")).toEqual({ workHours: 0, extraHours: 0 });
      expect(computeHours("2026-08-22T09:00:00Z", null)).toEqual({ workHours: 0, extraHours: 0 });
      expect(computeHours(undefined, undefined)).toEqual({ workHours: 0, extraHours: 0 });
    });

    it("calculates exact work hours and extra hours for a standard 9-hour workday (1h break, 8h standard)", () => {
      const inTime = "2026-08-22T09:00:00Z";
      const outTime = "2026-08-22T18:00:00Z"; // 9 hrs total - 1h break = 8h work
      const result = computeHours(inTime, outTime, 1, 8);
      expect(result).toEqual({ workHours: 8, extraHours: 0 });
    });

    it("calculates extra hours when work hours exceed standard 8 hours", () => {
      const inTime = "2026-08-22T09:00:00Z";
      const outTime = "2026-08-22T20:30:00Z"; // 11.5 hrs - 1h break = 10.5h work -> 2.5h extra
      const result = computeHours(inTime, outTime, 1, 8);
      expect(result).toEqual({ workHours: 10.5, extraHours: 2.5 });
    });

    it("floors work hours and extra hours at 0 if checkOut is before checkIn or total time <= breakHours", () => {
      const inTime = "2026-08-22T18:00:00Z";
      const outTime = "2026-08-22T09:00:00Z";
      expect(computeHours(inTime, outTime)).toEqual({ workHours: 0, extraHours: 0 });

      // 30 mins worked with 1h break
      expect(computeHours("2026-08-22T09:00:00Z", "2026-08-22T09:30:00Z", 1)).toEqual({ workHours: 0, extraHours: 0 });
    });
  });

  describe("deriveStatus", () => {
    it("D's Contract: NEVER overwrites a persisted LEAVE status", () => {
      const result = deriveStatus({
        existingStatus: "LEAVE",
        checkIn: "2026-08-22T09:00:00Z",
        checkOut: "2026-08-22T18:00:00Z",
        recordDate: "2026-08-22",
      });
      expect(result).toBe("LEAVE");
    });

    it("returns ABSENT if checkIn is missing", () => {
      expect(deriveStatus({ checkIn: null, recordDate: "2026-08-22" })).toBe("ABSENT");
    });

    it("returns PRESENT for full workday (>= 6 hours worked)", () => {
      const result = deriveStatus({
        checkIn: "2026-08-22T09:00:00Z",
        checkOut: "2026-08-22T16:00:00Z", // 7h - 1h break = 6h work
        recordDate: "2026-08-22",
      });
      expect(result).toBe("PRESENT");
    });

    it("returns HALF_DAY for partial workday (< 6 hours worked)", () => {
      const result = deriveStatus({
        checkIn: "2026-08-22T09:00:00Z",
        checkOut: "2026-08-22T14:59:00Z", // 5.98h - 1h break < 6h work
        recordDate: "2026-08-22",
      });
      expect(result).toBe("HALF_DAY");
    });

    it("returns HALF_DAY for past day check-in without check-out", () => {
      const today = new Date(2026, 7, 22); // Aug 22, 2026
      const result = deriveStatus({
        checkIn: "2026-08-21T09:00:00Z", // Past day: Aug 21
        checkOut: null,
        recordDate: "2026-08-21",
        referenceDate: today,
      });
      expect(result).toBe("HALF_DAY");
    });

    it("returns PRESENT for current day check-in without check-out (active shift)", () => {
      const today = new Date(2026, 7, 22); // Aug 22, 2026
      const result = deriveStatus({
        checkIn: "2026-08-22T09:00:00Z", // Today: Aug 22
        checkOut: null,
        recordDate: "2026-08-22",
        referenceDate: today,
      });
      expect(result).toBe("PRESENT");
    });
  });

  describe("isWorkingDay", () => {
    it("correctly identifies working days for 5-day week", () => {
      const monday = new Date(2026, 9, 5); // Oct 5, 2026 (Mon)
      const saturday = new Date(2026, 9, 3); // Oct 3, 2026 (Sat)
      const sunday = new Date(2026, 9, 4); // Oct 4, 2026 (Sun)

      expect(isWorkingDay(monday, 5, [])).toBe(true);
      expect(isWorkingDay(saturday, 5, [])).toBe(false);
      expect(isWorkingDay(sunday, 5, [])).toBe(false);
    });

    it("correctly identifies working days excluding public holidays", () => {
      const holiday = new Date(2026, 9, 2); // Gandhi Jayanti (Fri, Oct 2, 2026)
      expect(isWorkingDay(holiday, 5, ["2026-10-02"])).toBe(false);
    });
  });

  describe("computePayableDays", () => {
    it("calculates exact payable days for a full month scenario", () => {
      const refDate = new Date(2026, 9, 31); // Oct 31, 2026
      const records = [
        { date: "2026-10-01", checkInAt: "2026-10-01T09:00:00Z", checkOutAt: "2026-10-01T18:00:00Z", status: "PRESENT" as const },
        { date: "2026-10-05", checkInAt: "2026-10-05T09:00:00Z", checkOutAt: "2026-10-05T13:00:00Z", status: "HALF_DAY" as const },
        { date: "2026-10-06", checkInAt: "2026-10-06T09:00:00Z", checkOutAt: "2026-10-06T18:00:00Z", status: "PRESENT" as const },
      ];
      const leaves = [
        { startDate: "2026-10-07", endDate: "2026-10-07", type: "UNPAID" as const, status: "APPROVED" },
        { startDate: "2026-10-08", endDate: "2026-10-08", type: "PAID" as const, status: "APPROVED" },
      ];
      const holidays = ["2026-10-02"]; // Oct 2 public holiday

      const result = computePayableDays("2026-10-01", records, leaves, holidays, 5, refDate);

      // October 2026 has 31 days.
      // Weekday count = 22 days.
      // Minus 1 public holiday (Oct 2) = 21 total working days.
      expect(result.totalWorkingDays).toBe(21);
      expect(result.unpaidLeaveDays).toBe(1);

      // Worked 2 PRESENT days (Oct 1, Oct 6) + 1 HALF_DAY (Oct 5) + 1 PAID leave (Oct 8) = 3.5 worked/paid days.
      // Missing working days = 21 total - 1 unpaid leave - 3.5 worked/paid = 16.5 missing.
      expect(result.missingAttendanceDays).toBe(16.5);
      expect(result.payableDays).toBe(3.5);
    });
  });

  describe("Date Utility Helpers", () => {
    it("toISODateString formats dates in local YYYY-MM-DD format", () => {
      const dt = new Date(2026, 7, 22);
      expect(toISODateString(dt)).toBe("2026-08-22");
    });

    it("normalizeDate returns midnight UTC date for Prisma @db.Date compatibility", () => {
      const dt = new Date(2026, 7, 22, 14, 30, 0);
      const normalized = normalizeDate(dt);
      expect(normalized.getUTCFullYear()).toBe(2026);
      expect(normalized.getUTCMonth()).toBe(7);
      expect(normalized.getUTCDate()).toBe(22);
      expect(normalized.getUTCHours()).toBe(0);
      expect(normalized.getUTCMinutes()).toBe(0);
    });
  });
});
