"use client";

import { useState, useEffect, useTransition } from "react";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, CheckCircle2, AlertCircle, FileText, Briefcase } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  getEmployeeMonthlyAttendanceData,
  type EmployeeMonthRow,
} from "./actions";
import type { AttendanceStatus } from "@/lib/types";

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

function getStatusBadge(
  status: AttendanceStatus,
  isWorkingDay: boolean,
  isUpcoming = false
) {
  // A future working day has not happened yet - marking it ABSENT made the
  // rest of the month look like a wall of missed days.
  if (isUpcoming && isWorkingDay) {
    return <span className="text-muted-foreground">—</span>;
  }
  switch (status) {
    case "PRESENT":
      return (
        <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/25 border-emerald-500/30">
          PRESENT
        </Badge>
      );
    case "HALF_DAY":
      return (
        <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 hover:bg-amber-500/25 border-amber-500/30">
          HALF DAY
        </Badge>
      );
    case "LEAVE":
      return (
        <Badge className="bg-purple-500/15 text-purple-700 dark:text-purple-400 hover:bg-purple-500/25 border-purple-500/30">
          LEAVE
        </Badge>
      );
    case "ABSENT":
    default:
      if (!isWorkingDay) {
        return (
          <Badge variant="outline" className="text-muted-foreground border-border">
            OFF
          </Badge>
        );
      }
      return (
        <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-400 hover:bg-rose-500/25 border-rose-500/30">
          ABSENT
        </Badge>
      );
  }
}

export function EmployeeAttendanceView({ employeeId }: { employeeId: string }) {
  const currentDate = new Date();
  const [year, setYear] = useState<number>(currentDate.getFullYear());
  const [month, setMonth] = useState<number>(currentDate.getMonth() + 1); // 1-12
  const [data, setData] = useState<Awaited<ReturnType<typeof getEmployeeMonthlyAttendanceData>> | null>(null);
  const [isPending, startTransition] = useTransition();

  const loadData = (y: number, m: number) => {
    startTransition(async () => {
      try {
        const res = await getEmployeeMonthlyAttendanceData(employeeId, y, m);
        setData(res);
      } catch (err) {
        console.error("Failed to load attendance data:", err);
      }
    });
  };

  useEffect(() => {
    loadData(year, month);
  }, [employeeId, year, month]);

  const handlePrevMonth = () => {
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const yearsOptions = [year - 2, year - 1, year, year + 1];

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Attendance</h1>
          <p className="text-sm text-muted-foreground">
            Monthly attendance records and payroll working hours summary
          </p>
        </div>

        {/* Month Navigation (< > Oct v) */}
        <div className="flex items-center gap-2 bg-card border rounded-lg p-1.5 shadow-xs">
          <Button
            variant="ghost"
            size="icon"
            onClick={handlePrevMonth}
            disabled={isPending}
            className="h-8 w-8"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

          <div className="flex items-center gap-1.5">
            <Select
              value={String(month)}
              onValueChange={(val) => setMonth(Number(val))}
            >
              <SelectTrigger className="h-8 border-none shadow-none font-semibold focus:ring-0">
                <SelectValue placeholder="Month" />
              </SelectTrigger>
              <SelectContent>
                {MONTH_NAMES.map((name, idx) => (
                  <SelectItem key={name} value={String(idx + 1)}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={String(year)}
              onValueChange={(val) => setYear(Number(val))}
            >
              <SelectTrigger className="h-8 border-none shadow-none text-muted-foreground focus:ring-0">
                <SelectValue placeholder="Year" />
              </SelectTrigger>
              <SelectContent>
                {yearsOptions.map((y) => (
                  <SelectItem key={y} value={String(y)}>
                    {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={handleNextMonth}
            disabled={isPending}
            className="h-8 w-8"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Three Counters Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border-l-4 border-l-emerald-500 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Days Present
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {data ? data.summary.daysPresentCount : "—"}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Days worked in {MONTH_NAMES[month - 1]}
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-purple-500 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Leaves Count
            </CardTitle>
            <FileText className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
              {data ? data.summary.leavesCount : "—"}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Approved leaves taken
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-blue-500 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Working Days
            </CardTitle>
            <CalendarIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
              {data ? data.summary.totalWorkingDays : "—"}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Excluding weekends & holidays
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-amber-500 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Payable Days
            </CardTitle>
            <Briefcase className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
              {data ? data.summary.payableDays : "—"}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Consumed by Payroll
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Attendance Table */}
      <Card className="shadow-xs overflow-hidden border">
        <CardHeader className="border-b bg-muted/40 py-3">
          <CardTitle className="text-base font-semibold flex items-center justify-between">
            <span>Daily Records ({MONTH_NAMES[month - 1]} {year})</span>
            {isPending && <span className="text-xs text-muted-foreground animate-pulse">Refreshing...</span>}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/20">
                <TableHead className="w-[180px]">Date</TableHead>
                <TableHead>Check In</TableHead>
                <TableHead>Check Out</TableHead>
                <TableHead>Work Hours</TableHead>
                <TableHead>Extra Hours</TableHead>
                <TableHead className="text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data && data.rows.length > 0 ? (
                data.rows.map((row) => (
                  <TableRow
                    key={row.dateIso}
                    className={!row.isWorkingDay ? "bg-muted/30 text-muted-foreground" : ""}
                  >
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground w-8 uppercase">
                          {row.dayOfWeek}
                        </span>
                        <span>{row.formattedDate}</span>
                      </div>
                    </TableCell>
                    <TableCell>{row.checkInAt ?? "—"}</TableCell>
                    <TableCell>{row.checkOutAt ?? "—"}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {row.workHours > 0 ? `${row.workHours} hrs` : "—"}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-amber-600 dark:text-amber-400">
                      {row.extraHours > 0 ? `+${row.extraHours} hrs` : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      {getStatusBadge(row.status, row.isWorkingDay, row.isUpcoming)}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    No attendance records found for this period.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
