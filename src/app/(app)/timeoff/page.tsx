import { requireSession } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { labelForStatus, labelForType } from "@/lib/domain/leave";
import type { LeaveType } from "@/lib/types";
import { RequestDialog } from "./RequestDialog";
import { ApprovalButtons } from "./ApprovalButtons";
import { YearCalendar } from "./YearCalendar";

const TYPE_ORDER: LeaveType[] = ["PAID", "SICK", "UNPAID"];

// Cream card, navy for paid leave, amber for sick, muted for unpaid.
const ALLOCATION_SKIN: Record<LeaveType, Record<string, string>> = {
  PAID: {
    border: "border-l-primary",
    bg: "bg-primary/[0.05]",
    label: "text-primary",
    value: "text-primary",
    chip: "bg-primary/12 text-primary",
    bar: "bg-primary",
  },
  SICK: {
    border: "border-l-amber-500",
    bg: "bg-amber-500/[0.07]",
    label: "text-amber-700 dark:text-amber-500",
    value: "text-amber-700 dark:text-amber-500",
    chip: "bg-amber-500/15 text-amber-700 dark:text-amber-500",
    bar: "bg-amber-500",
  },
  UNPAID: {
    border: "border-l-muted-foreground/40",
    bg: "bg-muted/40",
    label: "text-muted-foreground",
    value: "text-foreground/70",
    chip: "bg-foreground/8 text-muted-foreground",
    bar: "bg-muted-foreground",
  },
};

function fmt(d: Date) {
  return d.toISOString().slice(0, 10);
}

function statusVariant(status: "PENDING" | "APPROVED" | "REJECTED") {
  if (status === "APPROVED") return "default" as const;
  if (status === "REJECTED") return "destructive" as const;
  return "secondary" as const;
}

export default async function TimeOffPage() {
  const session = await requireSession();
  const isAdmin = session.role === "ADMIN";
  const year = new Date().getUTCFullYear();

  // Only an admin files on behalf of someone else, so only an admin needs the
  // directory. Fetching it for everyone would ship the full staff list to an
  // employee's browser even though the picker is hidden from them.
  const [companyEmployees, holidays] = await Promise.all([
    isAdmin
      ? db.employee.findMany({
          where: { companyId: session.companyId },
          select: { id: true, firstName: true, lastName: true },
          orderBy: { firstName: "asc" },
        })
      : Promise.resolve([]),
    db.publicHoliday.findMany({
      where: { companyId: session.companyId },
      orderBy: { date: "asc" },
    }),
  ]);

  // Employees see only their own balances and history.
  const allocations = session.employeeId
    ? await db.leaveAllocation.findMany({
        where: { employeeId: session.employeeId, year },
      })
    : [];

  const myRequests = session.employeeId
    ? await db.leaveRequest.findMany({
        where: { employeeId: session.employeeId },
        orderBy: { startDate: "asc" },
      })
    : [];

  const pendingQueue = isAdmin
    ? await db.leaveRequest.findMany({
        where: {
          status: "PENDING",
          employee: { companyId: session.companyId },
        },
        include: { employee: { select: { firstName: true, lastName: true } } },
        orderBy: { startDate: "asc" },
      })
    : [];

  const allocationByType = new Map(allocations.map((a) => [a.type, a]));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-primary">Time Off</h1>
          <p className="text-sm text-muted-foreground">
            Balances, requests and the {year} leave calendar
          </p>
        </div>
        <RequestDialog
          isAdmin={isAdmin}
          employees={companyEmployees.map((e) => ({
            id: e.id,
            name: `${e.firstName} ${e.lastName}`,
          }))}
        />
      </div>

      {session.employeeId && (
        <div className="grid gap-4 sm:grid-cols-3">
          {TYPE_ORDER.map((type) => {
            const alloc = allocationByType.get(type);
            const allocated = Number(alloc?.allocatedDays ?? 0);
            const used = Number(alloc?.usedDays ?? 0);
            const available = allocated - used;
            const pct = allocated > 0 ? Math.min(100, (used / allocated) * 100) : 0;
            const skin = ALLOCATION_SKIN[type];
            return (
              <Card key={type} className={`overflow-hidden border-l-4 ${skin.border}`}>
                <CardContent className={`py-5 ${skin.bg}`}>
                  <div className="flex items-start justify-between">
                    <p className={`text-sm font-medium ${skin.label}`}>
                      {labelForType(type)}
                    </p>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${skin.chip}`}>
                      {type === "UNPAID" ? "unlimited" : `${allocated} / yr`}
                    </span>
                  </div>
                  <p className={`mt-2 text-4xl font-semibold tabular-nums ${skin.value}`}>
                    {type === "UNPAID" ? "∞" : String(available).padStart(2, "0")}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {type === "UNPAID"
                      ? "No balance required"
                      : `Days available · ${used} used of ${allocated}`}
                  </p>
                  {type !== "UNPAID" && (
                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-foreground/10">
                      <div
                        className={`h-full rounded-full ${skin.bar}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle>To Approve</CardTitle>
          </CardHeader>
          <CardContent>
            {pendingQueue.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nothing waiting for approval.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Start</TableHead>
                    <TableHead>End</TableHead>
                    <TableHead>Days</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pendingQueue.map((req) => (
                    <TableRow key={req.id}>
                      <TableCell className="font-medium">
                        {req.employee.firstName} {req.employee.lastName}
                      </TableCell>
                      <TableCell>{fmt(req.startDate)}</TableCell>
                      <TableCell>{fmt(req.endDate)}</TableCell>
                      <TableCell>{String(req.days)}</TableCell>
                      <TableCell>{labelForType(req.type)}</TableCell>
                      <TableCell>
                        <ApprovalButtons requestId={req.id} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {session.employeeId && (
        <Card>
          <CardHeader>
            <CardTitle>My Requests</CardTitle>
          </CardHeader>
          <CardContent>
            {myRequests.length === 0 ? (
              <p className="text-sm text-muted-foreground">No requests yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Start</TableHead>
                    <TableHead>End</TableHead>
                    <TableHead>Days</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {myRequests.map((req) => (
                    <TableRow key={req.id}>
                      <TableCell>{fmt(req.startDate)}</TableCell>
                      <TableCell>{fmt(req.endDate)}</TableCell>
                      <TableCell>{String(req.days)}</TableCell>
                      <TableCell>{labelForType(req.type)}</TableCell>
                      <TableCell>
                        <Badge variant={statusVariant(req.status)}>
                          {labelForStatus(req.status)}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_240px]">
        <Card>
          <CardHeader>
            <CardTitle>{year} Calendar</CardTitle>
          </CardHeader>
          <CardContent>
            <YearCalendar year={year} requests={myRequests} holidays={holidays} />
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Public Holidays</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {holidays.map((h) => (
              <div key={h.id} className="flex justify-between gap-2 text-sm">
                <span className="text-muted-foreground">{fmt(h.date)}</span>
                <span className="text-right font-medium">{h.name}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
