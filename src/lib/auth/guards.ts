import "server-only";
import { getSession, type SessionPayload } from "./session";

export class AuthError extends Error {
  constructor(message = "Not authenticated") {
    super(message);
    this.name = "AuthError";
  }
}

export class ForbiddenError extends Error {
  constructor(message = "Not authorized") {
    super(message);
    this.name = "ForbiddenError";
  }
}

/** Every server action opens with one of these guards. */
export async function requireSession(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) throw new AuthError();
  return session;
}

export async function requireAdmin(): Promise<SessionPayload> {
  const session = await requireSession();
  if (session.role !== "ADMIN") throw new ForbiddenError();
  return session;
}

/** Admin can act on any employee; an employee may only act on themself. */
export async function requireOwnEmployeeOrAdmin(
  employeeId: string
): Promise<SessionPayload> {
  const session = await requireSession();
  if (session.role === "ADMIN") return session;
  if (session.employeeId !== employeeId) throw new ForbiddenError();
  return session;
}
