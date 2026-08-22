import Link from "next/link";
import { requireSession } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { buttonVariants } from "@/components/ui/button";
import { normalizeDate } from "@/lib/domain/attendance";

function initialsFor(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

type DotStatus = "PRESENT" | "ON_LEAVE" | "AWAY";

/**
 * The C->A and D->A contracts: today's attendance row drives the dot.
 * A checked-in employee is green, an approved leave (written as a LEAVE row by
 * approveLeave) shows the plane, and anything else is amber.
 */
function StatusDot({ status }: { status: DotStatus }) {
  if (status === "ON_LEAVE") {
    return (
      <span
        className="absolute right-2 top-2 text-sm leading-none"
        title="On leave"
        aria-label="On leave"
      >
        ✈️
      </span>
    );
  }
  const color = status === "PRESENT" ? "bg-emerald-500" : "bg-amber-400";
  const label = status === "PRESENT" ? "Present" : "Away";
  return (
    <span
      className={`absolute right-2 top-2 h-2.5 w-2.5 rounded-full ${color}`}
      title={label}
      aria-label={label}
    />
  );
}

export default async function EmployeesPage() {
  const session = await requireSession();
  const isAdmin = session.role === "ADMIN";

  // An employee has no business browsing the company directory - they should
  // not be able to see who else works here, who the admins are, or open
  // anyone's card. Scoped in the QUERY, not hidden in the markup, so the data
  // never reaches the browser.
  const employees = await db.employee.findMany({
    where: isAdmin
      ? { companyId: session.companyId }
      : { id: session.employeeId ?? "__none__" },
    include: { user: true },
    orderBy: { firstName: "asc" },
  });

  const today = normalizeDate(new Date());
  const todaysAttendance = await db.attendanceRecord.findMany({
    where: { date: today, employeeId: { in: employees.map((e) => e.id) } },
    select: { employeeId: true, status: true, checkOutAt: true },
  });

  const statusByEmployee = new Map<string, DotStatus>();
  for (const record of todaysAttendance) {
    if (record.status === "LEAVE") {
      statusByEmployee.set(record.employeeId, "ON_LEAVE");
    } else if (record.status === "PRESENT" || record.status === "HALF_DAY") {
      // Still on the clock reads as present; once checked out they are away.
      statusByEmployee.set(record.employeeId, record.checkOutAt ? "AWAY" : "PRESENT");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">
          {isAdmin ? "Employees" : "My Details"}
        </h1>
        {isAdmin && (
          <Link href="/employees/new" className={buttonVariants()}>
            New
          </Link>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {employees.map((emp) => {
          const name = `${emp.firstName} ${emp.lastName}`;
          return (
            <Link key={emp.id} href={`/employees/${emp.id}`}>
              <Card className="relative transition hover:shadow-md">
                <StatusDot status={statusByEmployee.get(emp.id) ?? "AWAY"} />
                <CardContent className="flex flex-col items-center gap-2 py-6 text-center">
                  <Avatar className="h-14 w-14">
                    <AvatarFallback>{initialsFor(name)}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-medium">{name}</p>
                    <p className="text-xs text-muted-foreground">
                      {emp.jobPosition ?? "—"}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
