"use client";

import { useState, useEffect, useTransition } from "react";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Users, CheckCircle2, XCircle, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { getAdminDailyAttendanceData, type AdminDailyRow } from "./actions";
import type { AttendanceStatus } from "@/lib/types";

function initialsFor(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function getStatusBadge(status: AttendanceStatus) {
  switch (status) {
    case "PRESENT":
      return (
        <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30">
          PRESENT
        </Badge>
      );
    case "HALF_DAY":
      return (
        <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30">
          HALF DAY
        </Badge>
      );
    case "LEAVE":
      return (
        <Badge className="bg-purple-500/15 text-purple-700 dark:text-purple-400 border-purple-500/30">
          LEAVE
        </Badge>
      );
    case "ABSENT":
    default:
      return (
        <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30">
          ABSENT
        </Badge>
      );
  }
}

export function AdminAttendanceView() {
  const todayIso = new Date().toISOString().split("T")[0];
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [data, setData] = useState<Awaited<ReturnType<typeof getAdminDailyAttendanceData>> | null>(null);
  const [isPending, startTransition] = useTransition();

  const loadData = (dateIso: string) => {
    startTransition(async () => {
      try {
        const res = await getAdminDailyAttendanceData(dateIso);
        setData(res);
      } catch (err) {
        console.error("Failed to load admin attendance data:", err);
      }
    });
  };

  useEffect(() => {
    loadData(selectedDate);
  }, [selectedDate]);

  const handlePrevDay = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() - 1);
    setSelectedDate(d.toISOString().split("T")[0]);
  };

  const handleNextDay = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + 1);
    setSelectedDate(d.toISOString().split("T")[0]);
  };

  const presentCount = data ? data.rows.filter((r) => r.status === "PRESENT").length : 0;
  const halfDayCount = data ? data.rows.filter((r) => r.status === "HALF_DAY").length : 0;
  const absentCount = data ? data.rows.filter((r) => r.status === "ABSENT").length : 0;
  const leaveCount = data ? data.rows.filter((r) => r.status === "LEAVE").length : 0;

  return (
    <div className="space-y-6">
      {/* Header & Date Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Company Attendance</h1>
          <p className="text-sm text-muted-foreground">
            Daily attendance status for all employees
          </p>
        </div>

        {/* Date Navigation (< > Date v) */}
        <div className="flex items-center gap-2 bg-card border rounded-lg p-1.5 shadow-xs">
          <Button
            variant="ghost"
            size="icon"
            onClick={handlePrevDay}
            disabled={isPending}
            className="h-8 w-8"
            aria-label="Previous day"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

          <div className="flex items-center gap-2 px-2">
            <CalendarIcon className="h-4 w-4 text-muted-foreground" />
            <Input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="h-8 border-none shadow-none font-semibold focus-visible:ring-0 w-36"
            />
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={handleNextDay}
            disabled={isPending}
            className="h-8 w-8"
            aria-label="Next day"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Overview Stat Badges */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card className="p-4 flex items-center gap-3">
          <div className="p-2.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-lg">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-bold">{presentCount}</div>
            <div className="text-xs text-muted-foreground">Present</div>
          </div>
        </Card>

        <Card className="p-4 flex items-center gap-3">
          <div className="p-2.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-lg">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-bold">{halfDayCount}</div>
            <div className="text-xs text-muted-foreground">Half Day</div>
          </div>
        </Card>

        <Card className="p-4 flex items-center gap-3">
          <div className="p-2.5 bg-purple-500/10 text-purple-600 dark:text-purple-400 rounded-lg">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-bold">{leaveCount}</div>
            <div className="text-xs text-muted-foreground">On Leave</div>
          </div>
        </Card>

        <Card className="p-4 flex items-center gap-3">
          <div className="p-2.5 bg-rose-500/10 text-rose-600 dark:text-rose-400 rounded-lg">
            <XCircle className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-bold">{absentCount}</div>
            <div className="text-xs text-muted-foreground">Absent</div>
          </div>
        </Card>
      </div>

      {/* Main Table */}
      <Card className="shadow-xs overflow-hidden border">
        <CardHeader className="border-b bg-muted/40 py-3 flex flex-row items-center justify-between">
          <CardTitle className="text-base font-semibold">
            {data ? data.formattedDate : "Daily Overview"}
          </CardTitle>
          {isPending && <span className="text-xs text-muted-foreground animate-pulse">Loading...</span>}
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/20">
                <TableHead>Emp</TableHead>
                <TableHead>Check In</TableHead>
                <TableHead>Check Out</TableHead>
                <TableHead>Work Hours</TableHead>
                <TableHead>Extra Hours</TableHead>
                <TableHead className="text-right">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data && data.rows.length > 0 ? (
                data.rows.map((emp) => (
                  <TableRow key={emp.employeeId}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9">
                          <AvatarFallback className="text-xs bg-muted font-medium">
                            {initialsFor(emp.employeeName)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-semibold text-foreground">{emp.employeeName}</div>
                          <div className="text-xs text-muted-foreground">
                            {emp.jobPosition ?? emp.department ?? emp.loginId}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{emp.checkInAt ?? "—"}</TableCell>
                    <TableCell>{emp.checkOutAt ?? "—"}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {emp.workHours > 0 ? `${emp.workHours} hrs` : "—"}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-amber-600 dark:text-amber-400">
                      {emp.extraHours > 0 ? `+${emp.extraHours} hrs` : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      {getStatusBadge(emp.status)}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    No employees found for this date.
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
