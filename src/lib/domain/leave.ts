import type { LeaveType } from "@/lib/types";
import { normalizeDate } from "./attendance";

export interface HolidayLike {
  date: Date | string;
}

export interface LeaveRangeLike {
  startDate: Date | string;
  endDate: Date | string;
}

/**
 * Default yearly balances handed to every new employee. Shared by the seed and
 * the admin "New employee" flow so an employee created through the UI can file
 * time off immediately - previously only the seed created these, so anyone
 * added through the app had no allocation and every request was rejected.
 */
export const DEFAULT_LEAVE_ALLOCATIONS: ReadonlyArray<{
  type: LeaveType;
  allocatedDays: number;
}> = [
  { type: "PAID", allocatedDays: 24 },
  { type: "SICK", allocatedDays: 7 },
  { type: "UNPAID", allocatedDays: 0 },
];

export interface AllocationLike {
  allocatedDays: number;
  usedDays: number;
}

function toKey(date: Date | string): string {
  return normalizeDate(date).toISOString().slice(0, 10);
}

/** Saturday or Sunday, evaluated on the UTC-normalized day. */
export function isWeekend(date: Date | string): boolean {
  const day = normalizeDate(date).getUTCDay();
  return day === 0 || day === 6;
}

/**
 * Working days between start and end inclusive, excluding weekends and any
 * company public holiday that falls on a weekday.
 *
 * This is the number the allocation is drawn down by, so it must agree with
 * what approveLeave() writes into attendance - a mismatch would silently
 * over- or under-charge someone's balance.
 */
export function countLeaveDays(
  start: Date | string,
  end: Date | string,
  holidays: ReadonlyArray<HolidayLike> = []
): number {
  const from = normalizeDate(start);
  const to = normalizeDate(end);
  if (to.getTime() < from.getTime()) return 0;

  const holidayKeys = new Set(holidays.map((h) => toKey(h.date)));

  let count = 0;
  const cursor = new Date(from.getTime());
  while (cursor.getTime() <= to.getTime()) {
    if (!isWeekend(cursor) && !holidayKeys.has(toKey(cursor))) {
      count += 1;
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return count;
}

/** Every working day in the range - the days approveLeave() marks as LEAVE. */
export function eachLeaveDay(
  start: Date | string,
  end: Date | string,
  holidays: ReadonlyArray<HolidayLike> = []
): Date[] {
  const from = normalizeDate(start);
  const to = normalizeDate(end);
  if (to.getTime() < from.getTime()) return [];

  const holidayKeys = new Set(holidays.map((h) => toKey(h.date)));
  const days: Date[] = [];
  const cursor = new Date(from.getTime());
  while (cursor.getTime() <= to.getTime()) {
    if (!isWeekend(cursor) && !holidayKeys.has(toKey(cursor))) {
      days.push(new Date(cursor.getTime()));
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

export function rangesOverlap(a: LeaveRangeLike, b: LeaveRangeLike): boolean {
  const aStart = normalizeDate(a.startDate).getTime();
  const aEnd = normalizeDate(a.endDate).getTime();
  const bStart = normalizeDate(b.startDate).getTime();
  const bEnd = normalizeDate(b.endDate).getTime();
  return aStart <= bEnd && bStart <= aEnd;
}

export class LeaveValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LeaveValidationError";
  }
}

/** Rejects a request that overlaps an existing pending or approved one. */
export function assertNoOverlap(
  candidate: LeaveRangeLike,
  existing: ReadonlyArray<LeaveRangeLike>
): void {
  if (existing.some((e) => rangesOverlap(candidate, e))) {
    throw new LeaveValidationError(
      "This range overlaps a time off request you have already submitted."
    );
  }
}

/**
 * Unpaid leave deliberately bypasses the balance check - that is the whole
 * point of taking it once paid days are exhausted.
 */
export function assertSufficientAllocation(
  type: LeaveType,
  requestedDays: number,
  allocation: AllocationLike | null | undefined
): void {
  if (type === "UNPAID") return;

  if (!allocation) {
    throw new LeaveValidationError(`You have no ${labelForType(type)} allocation.`);
  }

  const remaining = allocation.allocatedDays - allocation.usedDays;
  if (requestedDays > remaining) {
    throw new LeaveValidationError(
      `Only ${remaining} day(s) of ${labelForType(type)} remaining; you requested ${requestedDays}.`
    );
  }
}

export function assertValidRange(start: Date | string, end: Date | string): void {
  const from = normalizeDate(start);
  const to = normalizeDate(end);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
    throw new LeaveValidationError("Please provide a valid start and end date.");
  }
  if (to.getTime() < from.getTime()) {
    throw new LeaveValidationError("The end date cannot be before the start date.");
  }
}

export function labelForType(type: LeaveType): string {
  switch (type) {
    case "PAID":
      return "Paid Time Off";
    case "SICK":
      return "Sick Leave";
    case "UNPAID":
      return "Unpaid Leave";
  }
}

/** Odoo-style vocabulary from the wireframe, over our stored enum. */
export function labelForStatus(status: "PENDING" | "APPROVED" | "REJECTED"): string {
  switch (status) {
    case "PENDING":
      return "To Approve";
    case "APPROVED":
      return "Validated";
    case "REJECTED":
      return "Refused";
  }
}
