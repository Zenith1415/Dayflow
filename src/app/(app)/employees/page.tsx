import Link from "next/link";
import { requireSession } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { buttonVariants } from "@/components/ui/button";

function initialsFor(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

// Status dot is a placeholder until C (attendance) and D (leave) wire the
// real contract in cross-stream integration — see CLAUDE.md §4.
function StatusDot() {
  return (
    <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-yellow-400" />
  );
}

export default async function EmployeesPage() {
  const session = await requireSession();

  const employees = await db.employee.findMany({
    where: { companyId: session.companyId },
    include: { user: true },
    orderBy: { firstName: "asc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Employees</h1>
        {session.role === "ADMIN" && (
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
                <StatusDot />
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
