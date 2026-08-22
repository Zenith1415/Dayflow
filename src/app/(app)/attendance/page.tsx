// Owned by C — check-in/out, work/extra hours, admin day view.
import { requireSession } from "@/lib/auth/guards";

export default async function AttendancePage() {
  await requireSession();
  return (
    <div>
      <h1 className="text-2xl font-semibold">Attendance</h1>
      <p className="mt-2 text-sm text-muted-foreground">Owned by C — not yet built.</p>
    </div>
  );
}
