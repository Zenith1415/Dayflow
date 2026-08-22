"use server";

import bcrypt from "bcryptjs";
import { requireAdmin } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { generateLoginId } from "@/lib/auth/loginId";

export type CreateEmployeeState =
  | { error: string }
  | { success: true; loginId: string; tempPassword: string }
  | null;

function randomTempPassword() {
  return Math.random().toString(36).slice(-6) + "A1!";
}

export async function createEmployee(
  _prevState: CreateEmployeeState,
  formData: FormData
): Promise<CreateEmployeeState> {
  const session = await requireAdmin();

  const firstName = String(formData.get("firstName") ?? "").trim();
  const lastName = String(formData.get("lastName") ?? "").trim();
  const jobPosition = String(formData.get("jobPosition") ?? "").trim();
  const department = String(formData.get("department") ?? "").trim();

  if (!firstName || !lastName) {
    return { error: "First and last name are required." };
  }

  const company = await db.company.findUnique({ where: { id: session.companyId } });
  if (!company) return { error: "Company not found." };

  const joiningYear = new Date().getFullYear();
  const { loginId, serialNo } = await generateLoginId(
    company.id,
    company.codePrefix,
    firstName,
    lastName,
    joiningYear
  );

  const tempPassword = randomTempPassword();
  const passwordHash = await bcrypt.hash(tempPassword, 10);

  const user = await db.user.create({
    data: {
      loginId,
      passwordHash,
      role: "EMPLOYEE",
      mustChangePassword: true,
    },
  });

  await db.employee.create({
    data: {
      companyId: company.id,
      userId: user.id,
      firstName,
      lastName,
      jobPosition: jobPosition || null,
      department: department || null,
      joiningYear,
      serialNo,
    },
  });

  return { success: true, loginId, tempPassword };
}
