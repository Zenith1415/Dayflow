import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { Shell } from "@/components/shell/Shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");

  let displayName = session.role === "ADMIN" ? "Admin" : "Employee";
  if (session.employeeId) {
    const employee = await db.employee.findUnique({
      where: { id: session.employeeId },
      select: { firstName: true, lastName: true },
    });
    if (employee) displayName = `${employee.firstName} ${employee.lastName}`;
  }

  return (
    <Shell session={session} displayName={displayName}>
      {children}
    </Shell>
  );
}
