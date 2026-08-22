"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth/guards";
import { db } from "@/lib/db";

export type ProfileState = { error?: string; success?: string } | null;

function toList(value: FormDataEntryValue | null) {
  return String(value ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

/**
 * Self-service edits only. Every action resolves the target employee from the
 * SESSION and never from the form, so an employee cannot post someone else's
 * id, and the field list is fixed here rather than trusted from the payload.
 */
export async function updateOwnResume(
  _prev: ProfileState,
  formData: FormData
): Promise<ProfileState> {
  const session = await requireSession();
  if (!session.employeeId) return { error: "No employee record on this account." };

  const employeeId = session.employeeId;
  const about = String(formData.get("about") ?? "");
  const loveAboutJob = String(formData.get("loveAboutJob") ?? "");
  const hobbies = toList(formData.get("hobbies"));
  const certifications = toList(formData.get("certifications"));

  await db.employeeResume.upsert({
    where: { employeeId },
    update: { about, loveAboutJob, hobbies, certifications },
    create: { employeeId, about, loveAboutJob, hobbies, certifications },
  });

  revalidatePath("/profile");
  return { success: "Resume saved." };
}

export async function updateOwnPrivateInfo(
  _prev: ProfileState,
  formData: FormData
): Promise<ProfileState> {
  const session = await requireSession();
  if (!session.employeeId) return { error: "No employee record on this account." };

  const employeeId = session.employeeId;
  const residingAddress = String(formData.get("residingAddress") ?? "").trim();

  await db.employeePrivateInfo.upsert({
    where: { employeeId },
    update: { residingAddress: residingAddress || null },
    create: { employeeId, residingAddress: residingAddress || null },
  });

  revalidatePath("/profile");
  return { success: "Private info saved." };
}

export async function updateOwnAccountInfo(
  _prev: ProfileState,
  formData: FormData
): Promise<ProfileState> {
  const session = await requireSession();
  if (!session.employeeId) return { error: "No employee record on this account." };

  const mobile = String(formData.get("mobile") ?? "").trim();
  const location = String(formData.get("location") ?? "").trim();
  const avatarBase64 = String(formData.get("avatarBase64") ?? "").trim();

  if (avatarBase64.length > 1_400_000) {
    return { error: "That image is too large - keep it under about 1 MB." };
  }

  await db.employee.update({
    where: { id: session.employeeId },
    data: {
      mobile: mobile || null,
      location: location || null,
      avatarBase64: avatarBase64 || null,
    },
  });

  revalidatePath("/profile");
  revalidatePath("/employees");
  return { success: "Account info saved." };
}
