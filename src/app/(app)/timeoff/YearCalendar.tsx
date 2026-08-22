import { normalizeDate } from "@/lib/domain/attendance";

type Status = "PENDING" | "APPROVED" | "REJECTED";

export interface CalendarRequest {
  startDate: Date;
  endDate: Date;
  status: Status;
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const DOW = ["M", "T", "W", "T", "F", "S", "S"];

function key(d: Date) {
  return d.toISOString().slice(0, 10);
}

export function YearCalendar({
  year,
  requests,
  holidays,
}: {
  year: number;
  requests: CalendarRequest[];
  holidays: Array<{ date: Date; name: string }>;
}) {
  // Colour EVERY calendar day the request spans, weekends and holidays
  // included - the request covers that stretch of the calendar even though
  // only working days are charged against the balance. Later statuses win so
  // an approved day never renders as merely pending.
  const dayStatus = new Map<string, Status>();
  const rank: Record<Status, number> = { REJECTED: 0, PENDING: 1, APPROVED: 2 };
  for (const req of requests) {
    const from = normalizeDate(req.startDate);
    const to = normalizeDate(req.endDate);
    if (to.getTime() < from.getTime()) continue;
    const cursor = new Date(from.getTime());
    while (cursor.getTime() <= to.getTime()) {
      const k = key(cursor);
      const current = dayStatus.get(k);
      if (!current || rank[req.status] > rank[current]) {
        dayStatus.set(k, req.status);
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }

  const holidayKeys = new Set(holidays.map((h) => key(h.date)));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 text-xs">
        <Legend className="bg-emerald-500" label="Validated" />
        <Legend className="bg-amber-400" label="To Approve" />
        <Legend className="bg-rose-500" label="Refused" />
        <Legend className="bg-sky-400" label="Public Holiday" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {MONTHS.map((name, monthIdx) => (
          <div key={name} className="rounded-lg border p-3">
            <p className="mb-2 text-sm font-medium">{name}</p>
            <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] text-muted-foreground">
              {DOW.map((d, i) => (
                <span key={i}>{d}</span>
              ))}
            </div>
            <MonthGrid
              year={year}
              monthIdx={monthIdx}
              dayStatus={dayStatus}
              holidayKeys={holidayKeys}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`inline-block h-3 w-3 rounded-sm ${className}`} />
      <span className="text-muted-foreground">{label}</span>
    </span>
  );
}

function MonthGrid({
  year,
  monthIdx,
  dayStatus,
  holidayKeys,
}: {
  year: number;
  monthIdx: number;
  dayStatus: Map<string, Status>;
  holidayKeys: Set<string>;
}) {
  const first = new Date(Date.UTC(year, monthIdx, 1));
  const daysInMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
  // Monday-first offset.
  const lead = (first.getUTCDay() + 6) % 7;

  const cells: Array<number | null> = [
    ...Array<null>(lead).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div className="mt-1 grid grid-cols-7 gap-0.5 text-center text-[11px]">
      {cells.map((day, i) => {
        if (day === null) return <span key={`p${i}`} />;
        const k = key(new Date(Date.UTC(year, monthIdx, day)));
        const status = dayStatus.get(k);
        const isHoliday = holidayKeys.has(k);

        let cls = "rounded-sm py-0.5";
        if (status === "APPROVED") cls += " bg-emerald-500 text-white font-medium";
        else if (status === "PENDING") cls += " bg-amber-400 text-black font-medium";
        else if (status === "REJECTED") cls += " bg-rose-500 text-white font-medium line-through";
        else if (isHoliday) cls += " bg-sky-400/80 text-white";
        else cls += " text-foreground/70";

        return (
          <span key={k} className={cls}>
            {day}
          </span>
        );
      })}
    </div>
  );
}
