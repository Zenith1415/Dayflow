"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { createSession, destroySession, getSession } from "@/lib/auth/session";
import { generateLoginId } from "@/lib/auth/loginId";
import { credentialWhere } from "@/lib/auth/credentials";

export type ActionState = { error?: string } | null;

function deriveCodePrefix(companyName: string) {
  const words = companyName.replace(/[^a-zA-Z ]/g, "").split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return companyName.replace(/[^a-zA-Z]/g, "").slice(0, 2).toUpperCase().padEnd(2, "X");
}

export async function signUpCompany(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const companyName = String(formData.get("companyName") ?? "").trim();
  const adminFirstName = String(formData.get("adminFirstName") ?? "").trim();
  const adminLastName = String(formData.get("adminLastName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!companyName || !adminFirstName || !adminLastName || !email || password.length < 8) {
    return { error: "All fields are required and password must be at least 8 characters." };
  }

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    return { error: "That email is already registered." };
  }

  const codePrefix = deriveCodePrefix(companyName);
  const joiningYear = new Date().getFullYear();

  const company = await db.company.create({
    data: { name: companyName, codePrefix },
  });

  const { loginId, serialNo } = await generateLoginId(
    company.id,
    codePrefix,
    adminFirstName,
    adminLastName,
    joiningYear
  );

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await db.user.create({
    data: {
      loginId,
      email,
      passwordHash,
      role: "ADMIN",
      mustChangePassword: false,
    },
  });

  const employee = await db.employee.create({
    data: {
      companyId: company.id,
      userId: user.id,
      firstName: adminFirstName,
      lastName: adminLastName,
      jobPosition: "Administrator",
      joiningYear,
      serialNo,
    },
  });

  await createSession({
    userId: user.id,
    employeeId: employee.id,
    companyId: company.id,
    role: "ADMIN",
    mustChangePassword: false,
  });

  redirect("/employees");
}

export async function logIn(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const rawId =
    formData.get("identifier") || formData.get("email") || formData.get("username");
  const identifier = String(rawId ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!identifier || !password) {
    return { error: "Login ID/email and password are required." };
  }

  const user = await db.user.findFirst({
    where: credentialWhere(identifier),
    include: { employee: true },
  });

  if (!user) return { error: "Invalid credentials." };

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) return { error: "Invalid credentials." };

  await createSession({
    userId: user.id,
    employeeId: user.employee?.id ?? null,
    companyId: user.employee?.companyId ?? "",
    role: user.role,
    mustChangePassword: user.mustChangePassword,
  });

  redirect(user.mustChangePassword ? "/change-password" : "/employees");
}

export async function logOut() {
  await destroySession();
  redirect("/login");
}

export async function changePassword(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { error: "Not authenticated." };

  const newPassword = String(formData.get("newPassword") ?? "");
  if (newPassword.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await db.user.update({
    where: { id: session.userId },
    data: { passwordHash, mustChangePassword: false },
  });

  await createSession({ ...session, mustChangePassword: false });
  redirect("/employees");
}
