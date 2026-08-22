"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { computeComponents, computeDeductions } from "@/lib/domain/payroll";
import { setSalaryStructure, type SalaryState } from "./salaryActions";

function inr(n: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);
}

function Row({
  label,
  value,
  hint,
  strong,
}: {
  label: string;
  value: string;
  hint?: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border/60 py-2 last:border-0">
      <span className={strong ? "text-sm font-medium" : "text-sm text-muted-foreground"}>
        {label}
        {hint && <span className="ml-1 text-xs text-muted-foreground/70">{hint}</span>}
      </span>
      <span
        className={
          strong
            ? "font-mono text-sm font-semibold text-primary"
            : "font-mono text-sm text-foreground"
        }
      >
        {value}
      </span>
    </div>
  );
}

export function SalaryBreakdown({ monthlyWage }: { monthlyWage: number }) {
  if (!monthlyWage || monthlyWage <= 0) return null;
  const c = computeComponents(monthlyWage);
  const d = computeDeductions(c.basic);
  const gross = c.basic + c.hra + c.standard + c.bonus + c.lta + c.fixed;
  const net = gross - d.pfEmployee - d.professionalTax;

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="rounded-xl border border-primary/15 bg-primary/[0.04] p-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-primary/80">
          Earnings
        </p>
        <Row label="Basic" hint="50% of wage" value={inr(c.basic)} />
        <Row label="HRA" hint="50% of basic" value={inr(c.hra)} />
        <Row label="Standard allowance" value={inr(c.standard)} />
        <Row label="Performance bonus" value={inr(c.bonus)} />
        <Row label="LTA" value={inr(c.lta)} />
        <Row label="Fixed allowance" hint="balance" value={inr(c.fixed)} />
        <Row label="Gross" value={inr(gross)} strong />
      </div>

      <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.06] p-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-amber-700 dark:text-amber-500">
          Deductions
        </p>
        <Row label="Provident fund" hint="12% of basic" value={`− ${inr(d.pfEmployee)}`} />
        <Row label="Professional tax" value={`− ${inr(d.professionalTax)}`} />
        <div className="mt-4 rounded-lg bg-primary px-4 py-3">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-medium text-primary-foreground/85">
              Net monthly pay
            </span>
            <span className="font-mono text-lg font-semibold text-primary-foreground">
              {inr(net)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Read-only view - what an employee sees on their own profile. */
export function SalaryReadOnly({
  monthlyWage,
  effectiveFrom,
}: {
  monthlyWage: number | null;
  effectiveFrom: string | null;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Salary Info</CardTitle>
        <CardDescription>
          {monthlyWage
            ? `Your current structure${effectiveFrom ? `, effective ${effectiveFrom}` : ""}. Only HR can change this.`
            : "Your HR team has not set up your salary structure yet."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {monthlyWage ? (
          <>
            <div className="rounded-xl border bg-card p-4">
              <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                Monthly wage
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-primary">
                {inr(monthlyWage)}
              </p>
            </div>
            <SalaryBreakdown monthlyWage={monthlyWage} />
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Nothing to show yet.</p>
        )}
      </CardContent>
    </Card>
  );
}

/** Editable view - HR only. */
export function SalaryEditor({
  employeeId,
  monthlyWage,
  workingDaysPerWeek,
  breakHours,
  effectiveFrom,
}: {
  employeeId: string;
  monthlyWage: number | null;
  workingDaysPerWeek: number;
  breakHours: number;
  effectiveFrom: string;
}) {
  const [state, formAction, pending] = useActionState<SalaryState, FormData>(
    setSalaryStructure,
    null
  );
  // Every field is controlled. Saving triggers revalidatePath, which re-renders
  // this component with fresh props - and changing defaultValue on an
  // already-initialized uncontrolled input is exactly what Base UI warns about.
  const [wage, setWage] = useState(monthlyWage ? String(monthlyWage) : "");
  const [days, setDays] = useState(String(workingDaysPerWeek));
  const [breaks, setBreaks] = useState(String(breakHours));
  const [effective, setEffective] = useState(effectiveFrom);
  const preview = Number(wage);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Salary Info</CardTitle>
        <CardDescription>
          Set by HR. Components recompute from the monthly wage and never exceed it.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="employeeId" value={employeeId} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor="monthlyWage">Monthly wage (₹)</Label>
              <Input
                id="monthlyWage"
                name="monthlyWage"
                type="number"
                min="1"
                step="0.01"
                value={wage}
                onChange={(e) => setWage(e.target.value)}
                placeholder="50000"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="workingDaysPerWeek">Working days / week</Label>
              <Input
                id="workingDaysPerWeek"
                name="workingDaysPerWeek"
                type="number"
                min="1"
                max="7"
                value={days}
                onChange={(e) => setDays(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="breakHours">Break hours</Label>
              <Input
                id="breakHours"
                name="breakHours"
                type="number"
                min="0"
                max="8"
                step="0.25"
                value={breaks}
                onChange={(e) => setBreaks(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="effectiveFrom">Effective from</Label>
              <Input
                id="effectiveFrom"
                name="effectiveFrom"
                type="date"
                value={effective}
                onChange={(e) => setEffective(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save salary structure"}
            </Button>
            {state?.error && <span className="text-sm text-destructive">{state.error}</span>}
            {state?.success && (
              <span className="text-sm text-emerald-700 dark:text-emerald-400">
                {state.success}
              </span>
            )}
          </div>
        </form>

        {preview > 0 ? (
          <SalaryBreakdown monthlyWage={preview} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Enter a monthly wage to see the computed breakdown.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
