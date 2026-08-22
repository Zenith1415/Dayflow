"use server";

import bcrypt from "bcryptjs";
import { requireAdmin } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { generateLoginId } from "@/lib/auth/loginId";
import { DEFAULT_LEAVE_ALLOCATIONS } from "@/lib/domain/leave";
import { credentialsEmail, sendMail } from "@/lib/mail";

export type CreateEmployeeState =
  | { error: string }
  | {
      success: true;
      loginId: string;
      tempPassword: string;
      email: string | null;
      mailDelivered: boolean;
      mailReason?: string;
    }
  | null;

function randomTempPassword() {
  // Avoids ambiguous characters (0/O, 1/l) since this gets read aloud or
  // retyped from a screen when mail delivery is not configured.
  const alphabet = "abcdefghjkmnpqrstuvwxyzACDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 10; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `${out}@1`;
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
  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  if (!firstName || !lastName) {
    return { error: "First and last name are required." };
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "That email address does not look valid." };
  }
  if (email) {
    const taken = await db.user.findUnique({ where: { email } });
    if (taken) return { error: "That email is already registered." };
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

  // One transaction: an employee without leave allocations cannot file any
  // time off request, so the two must never be created separately.
  await db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        loginId,
        email: email || null,
        passwordHash,
        role: "EMPLOYEE",
        mustChangePassword: true,
      },
    });

    const employee = await tx.employee.create({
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

    await tx.leaveAllocation.createMany({
      data: DEFAULT_LEAVE_ALLOCATIONS.map((a) => ({
        employeeId: employee.id,
        year: joiningYear,
        type: a.type,
        allocatedDays: a.allocatedDays,
      })),
      skipDuplicates: true,
    });
  });

  let mailDelivered = false;
  let mailReason: string | undefined;

  if (email) {
    const appUrl = process.env.APP_URL ?? "http://localhost:3000";
    const body = credentialsEmail({
      firstName,
      companyName: company.name,
      loginId,
      tempPassword,
      appUrl,
    });
    const result = await sendMail({ to: email, ...body });
    mailDelivered = result.delivered;
    mailReason = result.reason;
  } else {
    mailReason = "No email address was provided for this employee.";
  }

  return {
    success: true,
    loginId,
    tempPassword,
    email: email || null,
    mailDelivered,
    mailReason,
  };
}
