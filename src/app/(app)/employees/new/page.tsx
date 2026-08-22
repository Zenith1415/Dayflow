"use client";

import { useActionState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createEmployee, type CreateEmployeeState } from "./actions";

export default function NewEmployeePage() {
  const [state, formAction, pending] = useActionState<CreateEmployeeState, FormData>(
    createEmployee,
    null
  );

  if (state && "success" in state) {
    return (
      <div className="mx-auto max-w-md">
        <Card>
          <CardHeader>
            <CardTitle>Employee created</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {state.mailDelivered ? (
              <p className="text-sm text-muted-foreground">
                The login credentials have been emailed to{" "}
                <span className="font-medium text-foreground">{state.email}</span>.
              </p>
            ) : (
              <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
                <p className="font-medium">Not emailed — share these yourself.</p>
                <p className="mt-1 text-muted-foreground">{state.mailReason}</p>
              </div>
            )}

            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Visible to you only · not shown again
              </p>
              <div className="rounded-md border p-3 text-sm">
                <p>
                  Login ID:{" "}
                  <span className="font-mono font-medium">{state.loginId}</span>
                </p>
                <p>
                  Temp password:{" "}
                  <span className="font-mono font-medium">{state.tempPassword}</span>
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <a href="/employees" className={buttonVariants({ className: "flex-1" })}>
                Back to Employees
              </a>
              <a
                href="/employees/new"
                className={buttonVariants({ variant: "outline", className: "flex-1" })}
              >
                Add another
              </a>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md">
      <Card>
        <CardHeader>
          <CardTitle>New employee</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={formAction} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First name</Label>
                <Input id="firstName" name="firstName" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last name</Label>
                <Input id="lastName" name="lastName" required />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Work email</Label>
              <Input id="email" name="email" type="email" />
              <p className="text-xs text-muted-foreground">
                Their Login ID and temporary password are emailed here. Leave blank to
                hand the credentials over yourself.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="jobPosition">Job position</Label>
              <Input id="jobPosition" name="jobPosition" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="department">Department</Label>
              <Input id="department" name="department" />
            </div>
            {state && "error" in state && (
              <p className="text-sm text-destructive">{state.error}</p>
            )}
            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? "Creating…" : "Create employee"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
