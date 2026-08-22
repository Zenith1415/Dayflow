// Owned by D — allocation cards, request dialog, approval queue, year calendar.
import { requireSession } from "@/lib/auth/guards";

export default async function TimeOffPage() {
  await requireSession();
  return (
    <div>
      <h1 className="text-2xl font-semibold">Time Off</h1>
      <p className="mt-2 text-sm text-muted-foreground">Owned by D — not yet built.</p>
    </div>
  );
}
