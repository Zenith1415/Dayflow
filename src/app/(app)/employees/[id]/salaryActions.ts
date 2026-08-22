"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { normalizeDate } from "@/lib/domain/attendance";

export type SalaryState = { error?: string; success?: string } | null;

/**
 * Setting pay is HR's job alone - guarded with requireAdmin, never a hidden
 * form. Employees read their own figures on /profile but have no write path
 * to this action at all.
 */
export async function setSalaryStructure(
  _prev: SalaryState,
  formData: FormData
): Promise<SalaryState> {
  const session = await requireAdmin();

  const employeeId = String(formData.get("employeeId") ?? "");
  const wageRaw = String(formData.get("monthlyWage") ?? "").trim();
  const daysRaw = String(formData.get("workingDaysPerWeek") ?? "5").trim();
  const breakRaw = String(formData.get("breakHours") ?? "1").trim();
  const effectiveRaw = String(formData.get("effectiveFrom") ?? "").trim();

  const employee = await db.employee.findUnique({
    where: { id: employeeId },
    select: { companyId: true },
  });
  if (!employee) return { error: "Employee not found." };
  if (employee.companyId !== session.companyId) {
    return { error: "That employee is not in your company." };
  }

  const monthlyWage = Number(wageRaw);
  if (!wageRaw || !Number.isFinite(monthlyWage) || monthlyWage <= 0) {
    return { error: "Enter a monthly wage greater than zero." };
  }
  if (monthlyWage > 100_000_000) {
    return { error: "That monthly wage looks unrealistic." };
  }

  const workingDaysPerWeek = Number(daysRaw);
  if (!Number.isInteger(workingDaysPerWeek) || workingDaysPerWeek < 1 || workingDaysPerWeek > 7) {
    return { error: "Working days per week must be between 1 and 7." };
  }

  const breakHours = Number(breakRaw);
  if (!Number.isFinite(breakHours) || breakHours < 0 || breakHours > 8) {
    return { error: "Break hours must be between 0 and 8." };
  }

  const effectiveFrom = effectiveRaw
    ? normalizeDate(effectiveRaw)
    : normalizeDate(new Date());
  if (Number.isNaN(effectiveFrom.getTime())) {
    return { error: "Enter a valid effective date." };
  }

  // One structure per effective date: re-saving the same date corrects that
  // revision rather than stacking a duplicate on top of it.
  const existing = await db.salaryStructure.findFirst({
    where: { employeeId, effectiveFrom },
  });

  if (existing) {
    await db.salaryStructure.update({
      where: { id: existing.id },
      data: { monthlyWage, workingDaysPerWeek, breakHours },
    });
  } else {
    await db.salaryStructure.create({
      data: { employeeId, monthlyWage, workingDaysPerWeek, breakHours, effectiveFrom },
    });
  }

  revalidatePath(`/employees/${employeeId}`);
  revalidatePath("/profile");
  revalidatePath("/attendance");

  return { success: "Salary structure saved." };
}
