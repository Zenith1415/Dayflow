// Owned by B — profile form, Resume/Private Info/Salary Info tabs.
// Placeholder so the grid's links resolve before B builds this out.
import { requireOwnEmployeeOrAdmin } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { notFound } from "next/navigation";

export default async function EmployeeProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireOwnEmployeeOrAdmin(id);

  const employee = await db.employee.findUnique({ where: { id } });
  if (!employee) notFound();

  return (
    <div>
      <h1 className="text-2xl font-semibold">
        {employee.firstName} {employee.lastName}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Profile tabs (Resume / Private Info / Salary Info) — owned by B, not yet built.
      </p>
    </div>
  );
}
