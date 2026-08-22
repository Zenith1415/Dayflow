import type { AttendanceStatus, LeaveType } from "@/lib/types";

export interface ComputeHoursOptions {
  breakHours?: number;
  standardDayHours?: number;
}

export interface ComputeHoursResult {
  workHours: number;
  extraHours: number;
}

/**
 * Computes work hours and extra hours based on check-in and check-out timestamps.
 * workHours = max(0, totalTime - breakHours)
 * extraHours = max(0, workHours - standardDayHours)
 */
export function computeHours(
  checkIn: Date | string | null | undefined,
  checkOut: Date | string | null | undefined,
  breakHours: number = 1,
  standardDayHours: number = 8
): ComputeHoursResult {
  if (!checkIn || !checkOut) {
    return { workHours: 0, extraHours: 0 };
  }

  const start = typeof checkIn === "string" ? new Date(checkIn) : checkIn;
  const end = typeof checkOut === "string" ? new Date(checkOut) : checkOut;

  const diffMs = end.getTime() - start.getTime();
  if (isNaN(diffMs) || diffMs <= 0) {
    return { workHours: 0, extraHours: 0 };
  }

  const totalHours = diffMs / (1000 * 60 * 60);
  const netWorkHours = Math.max(0, totalHours - breakHours);
  const extraHours = Math.max(0, netWorkHours - standardDayHours);

  return {
    workHours: Math.round(netWorkHours * 100) / 100,
    extraHours: Math.round(extraHours * 100) / 100,
  };
}

export interface DeriveStatusParams {
  checkIn?: Date | string | null;
  checkOut?: Date | string | null;
  recordDate: Date | string;
  existingStatus?: AttendanceStatus | null;
  referenceDate?: Date;
  breakHours?: number;
}

/**
 * Derives attendance status:
 * - Never overwrite a persisted LEAVE row (D's contract).
 * - No check-in -> ABSENT.
 * - With check-out: workHours >= 6h -> PRESENT, <6h -> HALF_DAY.
 * - Check-in with no check-out on a past day -> HALF_DAY.
 * - Check-in with no check-out on today -> PRESENT.
 */
export function deriveStatus(params: DeriveStatusParams): AttendanceStatus {
  const {
    checkIn,
    checkOut,
    recordDate,
    existingStatus,
    referenceDate = new Date(),
    breakHours = 1,
  } = params;

  if (existingStatus === "LEAVE") {
    return "LEAVE";
  }

  if (!checkIn) {
    return "ABSENT";
  }

  if (checkOut) {
    const { workHours } = computeHours(checkIn, checkOut, breakHours);
    return workHours >= 6 ? "PRESENT" : "HALF_DAY";
  }

  // Check-in exists, but checkOut is missing (null/undefined)
  const recordDt = typeof recordDate === "string" ? new Date(recordDate) : recordDate;
  const recYear = recordDt.getFullYear();
  const recMonth = recordDt.getMonth();
  const recDay = recordDt.getDate();

  const refYear = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth();
  const refDay = referenceDate.getDate();

  const isPastDay =
    recYear < refYear ||
    (recYear === refYear && recMonth < refMonth) ||
    (recYear === refYear && recMonth === refMonth && recDay < refDay);

  if (isPastDay) {
    return "HALF_DAY";
  }

  return "PRESENT";
}

export interface PublicHolidayItem {
  date: Date | string;
  name: string;
}

export interface LeaveRequestItem {
  startDate: Date | string;
  endDate: Date | string;
  type: LeaveType;
  status: string; // "APPROVED" | ...
}

export interface AttendanceRecordItem {
  date: Date | string;
  checkInAt?: Date | string | null;
  checkOutAt?: Date | string | null;
  status: AttendanceStatus;
}

export interface ComputePayableDaysResult {
  totalWorkingDays: number;
  unpaidLeaveDays: number;
  missingAttendanceDays: number;
  payableDays: number;
  daysPresentCount: number;
  leavesCount: number;
}

/**
 * Normalizes a Date to midnight UTC for Prisma @db.Date compatibility.
 */
export function normalizeDate(date: Date | string = new Date()): Date {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
}

/**
 * Normalizes date to YYYY-MM-DD string in local time.
 */
export function toISODateString(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Checks if a given date is a working day (e.g., Mon-Fri for 5-day week, Mon-Sat for 6-day week)
 * and not a public holiday.
 */
export function isWorkingDay(
  date: Date,
  workingDaysPerWeek: number = 5,
  publicHolidays: (Date | string)[] = []
): boolean {
  const dayOfWeek = date.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat

  if (workingDaysPerWeek === 5) {
    if (dayOfWeek === 0 || dayOfWeek === 6) return false;
  } else if (workingDaysPerWeek === 6) {
    if (dayOfWeek === 0) return false;
  }

  const iso = toISODateString(date);
  const isHoliday = publicHolidays.some((h) => toISODateString(h) === iso);
  if (isHoliday) return false;

  return true;
}

/**
 * Calculates total working days, unpaid leave, missing attendance, and payable days
 * for an employee in a given month.
 */
export function computePayableDays(
  month: Date | string,
  records: AttendanceRecordItem[] = [],
  leaveRequests: LeaveRequestItem[] = [],
  publicHolidays: (Date | string)[] = [],
  workingDaysPerWeek: number = 5,
  referenceDate: Date = new Date()
): ComputePayableDaysResult {
  const mDate = typeof month === "string" ? new Date(month) : month;
  const year = mDate.getFullYear();
  const monthIdx = mDate.getMonth();

  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();

  let totalWorkingDays = 0;
  let unpaidLeaveDays = 0;
  let missingAttendanceDays = 0;
  let daysPresentCount = 0;
  let leavesCount = 0;

  const recordMap = new Map<string, AttendanceRecordItem>();
  for (const rec of records) {
    recordMap.set(toISODateString(rec.date), rec);
  }

  const holidayISOs = publicHolidays.map((h) => toISODateString(h));

  const refISO = toISODateString(referenceDate);

  for (let day = 1; day <= daysInMonth; day++) {
    const current = new Date(year, monthIdx, day);
    const iso = toISODateString(current);

    const isWorkDay = isWorkingDay(current, workingDaysPerWeek, holidayISOs);

    if (isWorkDay) {
      totalWorkingDays++;
    }

    const rec = recordMap.get(iso);
    const isPastOrToday = iso <= refISO;

    // Check leave request matching this day
    const approvedLeave = leaveRequests.find((l) => {
      if (l.status !== "APPROVED") return false;
      const s = toISODateString(l.startDate);
      const e = toISODateString(l.endDate);
      return iso >= s && iso <= e;
    });

    if (approvedLeave) {
      leavesCount++;
      if (approvedLeave.type === "UNPAID") {
        unpaidLeaveDays += 1;
      }
      continue;
    }

    if (rec) {
      if (rec.status === "LEAVE") {
        leavesCount++;
      } else if (rec.status === "PRESENT") {
        daysPresentCount++;
      } else if (rec.status === "HALF_DAY") {
        daysPresentCount += 0.5;
        if (isWorkDay && isPastOrToday) {
          missingAttendanceDays += 0.5;
        }
      } else if (rec.status === "ABSENT") {
        if (isWorkDay && isPastOrToday) {
          missingAttendanceDays += 1;
        }
      }
    } else {
      // No attendance record
      if (isWorkDay && isPastOrToday) {
        missingAttendanceDays += 1;
      }
    }
  }

  const payableDays = Math.max(
    0,
    Math.round((totalWorkingDays - unpaidLeaveDays - missingAttendanceDays) * 100) / 100
  );

  return {
    totalWorkingDays,
    unpaidLeaveDays: Math.round(unpaidLeaveDays * 100) / 100,
    missingAttendanceDays: Math.round(missingAttendanceDays * 100) / 100,
    payableDays,
    daysPresentCount: Math.round(daysPresentCount * 100) / 100,
    leavesCount,
  };
}
