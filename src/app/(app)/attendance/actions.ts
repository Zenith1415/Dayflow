"use server";

import { revalidatePath } from "next/cache";
import { requireSession, requireAdmin, requireOwnEmployeeOrAdmin } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import {
  deriveStatus,
  computeHours,
  computePayableDays,
  normalizeDate,
  toISODateString,
} from "@/lib/domain/attendance";
import type { AttendanceStatus } from "@/lib/types";

export interface AttendanceState {
  isCheckedIn: boolean;
  isCheckedOut: boolean;
  checkInAt: string | null;
  checkOutAt: string | null;
  status: AttendanceStatus | null;
  formattedCheckInTime: string | null;
}

export async function getTodayAttendanceState(): Promise<AttendanceState | null> {
  const session = await requireSession();
  if (!session.employeeId) return null;

  const today = normalizeDate(new Date());

  const record = await db.attendanceRecord.findUnique({
    where: {
      employeeId_date: {
        employeeId: session.employeeId,
        date: today,
      },
    },
  });

  if (!record) {
    return {
      isCheckedIn: false,
      isCheckedOut: false,
      checkInAt: null,
      checkOutAt: null,
      status: null,
      formattedCheckInTime: null,
    };
  }

  const checkInAt = record.checkInAt ? record.checkInAt.toISOString() : null;
  const checkOutAt = record.checkOutAt ? record.checkOutAt.toISOString() : null;

  let formattedCheckInTime: string | null = null;
  if (record.checkInAt) {
    formattedCheckInTime = new Date(record.checkInAt).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  }

  return {
    isCheckedIn: !!record.checkInAt && !record.checkOutAt,
    isCheckedOut: !!record.checkInAt && !!record.checkOutAt,
    checkInAt,
    checkOutAt,
    status: record.status as AttendanceStatus,
    formattedCheckInTime,
  };
}

export async function checkInAction() {
  const session = await requireSession();
  if (!session.employeeId) {
    throw new Error("Only employees can check in.");
  }

  const now = new Date();
  const today = normalizeDate(now);

  const existing = await db.attendanceRecord.findUnique({
    where: {
      employeeId_date: {
        employeeId: session.employeeId,
        date: today,
      },
    },
  });

  // Idempotent: If already checked in today, return existing
  if (existing?.checkInAt) {
    return {
      success: true,
      alreadyCheckedIn: true,
      record: existing,
    };
  }

  const newStatus = deriveStatus({
    checkIn: now,
    recordDate: today,
    existingStatus: existing?.status as AttendanceStatus | undefined,
  });

  let record;
  if (existing) {
    record = await db.attendanceRecord.update({
      where: { id: existing.id },
      data: {
        checkInAt: now,
        status: newStatus,
        source: "SELF",
      },
    });
  } else {
    record = await db.attendanceRecord.create({
      data: {
        employeeId: session.employeeId,
        date: today,
        checkInAt: now,
        status: newStatus,
        source: "SELF",
      },
    });
  }

  revalidatePath("/");
  revalidatePath("/attendance");

  return {
    success: true,
    alreadyCheckedIn: false,
    record,
  };
}

export async function checkOutAction() {
  const session = await requireSession();
  if (!session.employeeId) {
    throw new Error("Only employees can check out.");
  }

  const now = new Date();
  const today = normalizeDate(now);

  const existing = await db.attendanceRecord.findUnique({
    where: {
      employeeId_date: {
        employeeId: session.employeeId,
        date: today,
      },
    },
  });

  if (!existing || !existing.checkInAt) {
    throw new Error("Cannot check out without checking in first.");
  }

  // Idempotent: If already checked out today, return existing
  if (existing.checkOutAt) {
    return {
      success: true,
      alreadyCheckedOut: true,
      record: existing,
    };
  }

  // Fetch employee salary structure to get breakHours if configured
  const salaryStructure = await db.salaryStructure.findFirst({
    where: { employeeId: session.employeeId },
    orderBy: { effectiveFrom: "desc" },
  });

  const breakHours = salaryStructure?.breakHours ? Number(salaryStructure.breakHours) : 1;

  const newStatus = deriveStatus({
    checkIn: existing.checkInAt,
    checkOut: now,
    recordDate: today,
    existingStatus: existing.status as AttendanceStatus,
    breakHours,
  });

  const record = await db.attendanceRecord.update({
    where: { id: existing.id },
    data: {
      checkOutAt: now,
      status: newStatus,
    },
  });

  revalidatePath("/");
  revalidatePath("/attendance");

  return {
    success: true,
    alreadyCheckedOut: false,
    record,
  };
}

export interface EmployeeMonthRow {
  dateIso: string;
  formattedDate: string;
  dayOfWeek: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  workHours: number;
  extraHours: number;
  status: AttendanceStatus;
  isWorkingDay: boolean;
  /** A working day later than today: nothing has happened yet, so it is
   *  neither present nor absent. Without this, the rest of the month renders
   *  as a wall of ABSENT. */
  isUpcoming: boolean;
}

export async function getEmployeeMonthlyAttendanceData(
  targetEmployeeId?: string,
  year?: number,
  month?: number // 1-12
) {
  const session = await requireSession();
  const employeeId = targetEmployeeId || session.employeeId;

  if (!employeeId) {
    throw new Error("Employee ID required.");
  }

  await requireOwnEmployeeOrAdmin(employeeId);

  const now = new Date();
  const selectedYear = year ?? now.getFullYear();
  const selectedMonth = month ?? now.getMonth() + 1; // 1-indexed

  const startDate = new Date(Date.UTC(selectedYear, selectedMonth - 1, 1));
  const endDate = new Date(Date.UTC(selectedYear, selectedMonth, 0));

  const employee = await db.employee.findUnique({
    where: { id: employeeId },
    include: {
      salaryStructures: {
        orderBy: { effectiveFrom: "desc" },
        take: 1,
      },
    },
  });

  if (!employee) {
    throw new Error("Employee not found.");
  }

  const breakHours = employee.salaryStructures[0]?.breakHours
    ? Number(employee.salaryStructures[0].breakHours)
    : 1;
  const workingDaysPerWeek = employee.salaryStructures[0]?.workingDaysPerWeek ?? 5;

  const records = await db.attendanceRecord.findMany({
    where: {
      employeeId,
      date: {
        gte: startDate,
        lte: endDate,
      },
    },
    orderBy: { date: "asc" },
  });

  const leaveRequests = await db.leaveRequest.findMany({
    where: {
      employeeId,
      status: "APPROVED",
      OR: [
        { startDate: { gte: startDate, lte: endDate } },
        { endDate: { gte: startDate, lte: endDate } },
      ],
    },
  });

  const publicHolidays = await db.publicHoliday.findMany({
    where: {
      companyId: session.companyId,
      date: {
        gte: startDate,
        lte: endDate,
      },
    },
  });

  const payableSummary = computePayableDays(
    startDate,
    records.map((r) => ({
      date: r.date,
      checkInAt: r.checkInAt,
      checkOutAt: r.checkOutAt,
      status: r.status as AttendanceStatus,
    })),
    leaveRequests.map((l) => ({
      startDate: l.startDate,
      endDate: l.endDate,
      type: l.type,
      status: l.status,
    })),
    publicHolidays.map((h) => h.date),
    workingDaysPerWeek
  );

  const daysInMonth = endDate.getDate();
  const rows: EmployeeMonthRow[] = [];

  const recordMap = new Map<string, typeof records[0]>();
  for (const r of records) {
    recordMap.set(toISODateString(r.date), r);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dateObj = new Date(selectedYear, selectedMonth - 1, day);
    const dateIso = toISODateString(dateObj);

    const rec = recordMap.get(dateIso);
    const checkInStr = rec?.checkInAt
      ? new Date(rec.checkInAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true })
      : null;
    const checkOutStr = rec?.checkOutAt
      ? new Date(rec.checkOutAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true })
      : null;

    const { workHours, extraHours } = computeHours(
      rec?.checkInAt,
      rec?.checkOutAt,
      breakHours
    );

    const dayOfWeekStr = dateObj.toLocaleDateString("en-US", { weekday: "short" });
    const formattedDate = dateObj.toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
    });

    const isHoliday = publicHolidays.some((h) => toISODateString(h.date) === dateIso);
    const dayOfWeekNum = dateObj.getDay();
    const isWeekend = workingDaysPerWeek === 5 ? dayOfWeekNum === 0 || dayOfWeekNum === 6 : dayOfWeekNum === 0;

    let derivedStatus: AttendanceStatus = rec?.status as AttendanceStatus ?? "ABSENT";
    if (!rec) {
      if (isHoliday || isWeekend) {
        derivedStatus = "ABSENT";
      }
    }

    const todayIso = toISODateString(new Date());
    const isUpcoming = !rec && dateIso > todayIso;

    rows.push({
      dateIso,
      formattedDate,
      dayOfWeek: dayOfWeekStr,
      checkInAt: checkInStr,
      checkOutAt: checkOutStr,
      workHours,
      extraHours,
      status: derivedStatus,
      isWorkingDay: !isWeekend && !isHoliday,
      isUpcoming,
    });
  }

  return {
    year: selectedYear,
    month: selectedMonth,
    employeeName: `${employee.firstName} ${employee.lastName}`,
    summary: payableSummary,
    rows,
  };
}

export interface AdminDailyRow {
  employeeId: string;
  employeeName: string;
  loginId: string;
  avatarBase64: string | null;
  jobPosition: string | null;
  department: string | null;
  checkInAt: string | null;
  checkOutAt: string | null;
  workHours: number;
  extraHours: number;
  status: AttendanceStatus;
}

export async function getAdminDailyAttendanceData(targetDateIso?: string) {
  const session = await requireAdmin();

  const targetDt = targetDateIso ? new Date(targetDateIso) : new Date();
  const dbDate = normalizeDate(targetDt);

  const employees = await db.employee.findMany({
    where: { companyId: session.companyId },
    include: {
      user: true,
      salaryStructures: {
        orderBy: { effectiveFrom: "desc" },
        take: 1,
      },
      attendanceRecords: {
        where: { date: dbDate },
      },
    },
    orderBy: { firstName: "asc" },
  });

  const rows: AdminDailyRow[] = employees.map((emp) => {
    const rec = emp.attendanceRecords[0];
    const breakHours = emp.salaryStructures[0]?.breakHours
      ? Number(emp.salaryStructures[0].breakHours)
      : 1;

    const checkInStr = rec?.checkInAt
      ? new Date(rec.checkInAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true })
      : null;

    const checkOutStr = rec?.checkOutAt
      ? new Date(rec.checkOutAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true })
      : null;

    const { workHours, extraHours } = computeHours(
      rec?.checkInAt,
      rec?.checkOutAt,
      breakHours
    );

    return {
      employeeId: emp.id,
      employeeName: `${emp.firstName} ${emp.lastName}`,
      loginId: emp.user.loginId,
      avatarBase64: emp.avatarBase64,
      jobPosition: emp.jobPosition,
      department: emp.department,
      checkInAt: checkInStr,
      checkOutAt: checkOutStr,
      workHours,
      extraHours,
      status: (rec?.status as AttendanceStatus) ?? "ABSENT",
    };
  });

  return {
    dateIso: toISODateString(targetDt),
    formattedDate: targetDt.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "2-digit",
      year: "numeric",
    }),
    rows,
  };
}
