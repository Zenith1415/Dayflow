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
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Share these credentials with the employee now — they won&apos;t be shown
              again.
            </p>
            <div className="rounded-md border p-3 text-sm">
              <p>
                Login ID: <span className="font-mono font-medium">{state.loginId}</span>
              </p>
              <p>
                Temp password:{" "}
                <span className="font-mono font-medium">{state.tempPassword}</span>
              </p>
            </div>
            <a href="/employees" className={buttonVariants({ className: "w-full" })}>
              Back to Employees
            </a>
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
              {pending ? "Creating..." : "Create employee"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
