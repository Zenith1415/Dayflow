"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin, requireSession } from "@/lib/auth/guards";
import { normalizeDate } from "@/lib/domain/attendance";
import {
  assertNoOverlap,
  assertSufficientAllocation,
  assertValidRange,
  countLeaveDays,
  eachLeaveDay,
  LeaveValidationError,
} from "@/lib/domain/leave";
import type { LeaveType } from "@/lib/types";

export type TimeOffState = { error?: string; success?: string } | null;

const LEAVE_TYPES: LeaveType[] = ["PAID", "SICK", "UNPAID"];

function parseType(value: unknown): LeaveType {
  const t = String(value ?? "");
  if (!LEAVE_TYPES.includes(t as LeaveType)) {
    throw new LeaveValidationError("Please choose a valid time off type.");
  }
  return t as LeaveType;
}

const MAX_ATTACHMENT_BYTES = 1_000_000;

async function readAttachment(formData: FormData): Promise<string | null> {
  const file = formData.get("attachment");
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > MAX_ATTACHMENT_BYTES) {
    throw new LeaveValidationError("Attachment must be smaller than 1 MB.");
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  return `data:${file.type || "application/octet-stream"};base64,${buffer.toString("base64")}`;
}

/**
 * Employees may only ever file for themselves; an admin may file on behalf of
 * anyone in their own company. The target is resolved server-side rather than
 * trusted from the form.
 */
async function resolveTargetEmployee(formData: FormData) {
  const session = await requireSession();
  const requested = String(formData.get("employeeId") ?? "").trim();

  if (session.role !== "ADMIN") {
    if (!session.employeeId) {
      throw new LeaveValidationError("Your account is not linked to an employee record.");
    }
    return { session, employeeId: session.employeeId };
  }

  const employeeId = requested || session.employeeId;
  if (!employeeId) {
    throw new LeaveValidationError("Please choose an employee.");
  }

  const employee = await db.employee.findUnique({
    where: { id: employeeId },
    select: { companyId: true },
  });
  if (!employee || employee.companyId !== session.companyId) {
    throw new LeaveValidationError("That employee is not in your company.");
  }
  return { session, employeeId };
}

export async function requestTimeOff(
  _prev: TimeOffState,
  formData: FormData
): Promise<TimeOffState> {
  try {
    const { employeeId } = await resolveTargetEmployee(formData);

    const type = parseType(formData.get("type"));
    const startRaw = String(formData.get("startDate") ?? "");
    const endRaw = String(formData.get("endDate") ?? "");
    const description = String(formData.get("description") ?? "").trim() || null;

    if (!startRaw || !endRaw) {
      return { error: "Please provide both a start and end date." };
    }
    assertValidRange(startRaw, endRaw);

    const startDate = normalizeDate(startRaw);
    const endDate = normalizeDate(endRaw);
    const year = startDate.getUTCFullYear();

    const employee = await db.employee.findUnique({
      where: { id: employeeId },
      select: { companyId: true },
    });
    if (!employee) return { error: "Employee not found." };

    const holidays = await db.publicHoliday.findMany({
      where: { companyId: employee.companyId },
      select: { date: true },
    });

    const days = countLeaveDays(startDate, endDate, holidays);
    if (days === 0) {
      return { error: "That range contains no working days." };
    }

    const existing = await db.leaveRequest.findMany({
      where: { employeeId, status: { in: ["PENDING", "APPROVED"] } },
      select: { startDate: true, endDate: true },
    });
    assertNoOverlap({ startDate, endDate }, existing);

    const allocation = await db.leaveAllocation.findUnique({
      where: { employeeId_year_type: { employeeId, year, type } },
    });
    assertSufficientAllocation(
      type,
      days,
      allocation
        ? {
            allocatedDays: Number(allocation.allocatedDays),
            usedDays: Number(allocation.usedDays),
          }
        : null
    );

    const attachmentBase64 = await readAttachment(formData);

    await db.leaveRequest.create({
      data: {
        employeeId,
        type,
        startDate,
        endDate,
        days,
        description,
        attachmentBase64,
        status: "PENDING",
      },
    });

    revalidatePath("/timeoff");
    return { success: `Request submitted for ${days} day(s).` };
  } catch (err) {
    if (err instanceof LeaveValidationError) return { error: err.message };
    throw err;
  }
}

/**
 * Approval is one transaction: stamp the decision, draw down the allocation,
 * and write a LEAVE attendance row for each working day. If any part fails the
 * whole thing rolls back - a half-applied approval would leave the balance and
 * the attendance table disagreeing with each other.
 */
export async function approveLeave(
  _prev: TimeOffState,
  formData: FormData
): Promise<TimeOffState> {
  try {
    const session = await requireAdmin();
    const requestId = String(formData.get("requestId") ?? "");

    const request = await db.leaveRequest.findUnique({
      where: { id: requestId },
      include: { employee: { select: { companyId: true } } },
    });
    if (!request) return { error: "Request not found." };
    if (request.employee.companyId !== session.companyId) {
      return { error: "That request is not in your company." };
    }
    if (request.status !== "PENDING") {
      return { error: "That request has already been decided." };
    }

    const holidays = await db.publicHoliday.findMany({
      where: { companyId: request.employee.companyId },
      select: { date: true },
    });
    const days = eachLeaveDay(request.startDate, request.endDate, holidays);
    const year = normalizeDate(request.startDate).getUTCFullYear();

    await db.$transaction(async (tx) => {
      await tx.leaveRequest.update({
        where: { id: request.id },
        data: {
          status: "APPROVED",
          decidedById: session.userId,
          decidedAt: new Date(),
        },
      });

      await tx.leaveAllocation.updateMany({
        where: { employeeId: request.employeeId, year, type: request.type },
        data: { usedDays: { increment: Number(request.days) } },
      });

      for (const day of days) {
        await tx.attendanceRecord.upsert({
          where: { employeeId_date: { employeeId: request.employeeId, date: day } },
          update: { status: "LEAVE", source: "SYSTEM" },
          create: {
            employeeId: request.employeeId,
            date: day,
            status: "LEAVE",
            source: "SYSTEM",
          },
        });
      }
    });

    revalidatePath("/timeoff");
    revalidatePath("/attendance");
    revalidatePath("/employees");
    return { success: "Request approved." };
  } catch (err) {
    if (err instanceof LeaveValidationError) return { error: err.message };
    throw err;
  }
}

export async function rejectLeave(
  _prev: TimeOffState,
  formData: FormData
): Promise<TimeOffState> {
  const session = await requireAdmin();
  const requestId = String(formData.get("requestId") ?? "");

  const request = await db.leaveRequest.findUnique({
    where: { id: requestId },
    include: { employee: { select: { companyId: true } } },
  });
  if (!request) return { error: "Request not found." };
  if (request.employee.companyId !== session.companyId) {
    return { error: "That request is not in your company." };
  }
  if (request.status !== "PENDING") {
    return { error: "That request has already been decided." };
  }

  await db.leaveRequest.update({
    where: { id: request.id },
    data: {
      status: "REJECTED",
      decidedById: session.userId,
      decidedAt: new Date(),
    },
  });

  revalidatePath("/timeoff");
  return { success: "Request refused." };
}
