"use client";

import { useActionState, useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { requestTimeOff, type TimeOffState } from "./actions";

const TYPES = [
  { value: "PAID", label: "Paid Time Off" },
  { value: "SICK", label: "Sick Leave" },
  { value: "UNPAID", label: "Unpaid Leave" },
];

export function RequestDialog({
  employees,
  isAdmin,
}: {
  employees: Array<{ id: string; name: string }>;
  isAdmin: boolean;
}) {
  const [open, setOpen] = useState(false);
  // The "To" field cannot precede "From" - enforced in the picker itself so
  // the user cannot even choose an invalid range, on top of the server-side
  // assertValidRange check.
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [state, formAction, pending] = useActionState<TimeOffState, FormData>(
    requestTimeOff,
    null
  );

  useEffect(() => {
    if (state?.success) {
      setOpen(false);
      setStartDate("");
      setEndDate("");
    }
  }, [state]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button>New</Button>} />
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New Time Off Request</DialogTitle>
        </DialogHeader>
        <form action={formAction} className="space-y-4">
          {isAdmin && (
            <div className="space-y-2">
              <Label htmlFor="employeeId">Employee</Label>
              <select
                id="employeeId"
                name="employeeId"
                className="h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
              >
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="type">Time Off Type</Label>
            <select
              id="type"
              name="type"
              className="h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
            >
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="startDate">From</Label>
              <Input
                id="startDate"
                name="startDate"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (endDate && e.target.value && endDate < e.target.value) {
                    setEndDate(e.target.value);
                  }
                }}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="endDate">To</Label>
              <Input
                id="endDate"
                name="endDate"
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" name="description" rows={3} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="attachment">Attachment</Label>
            <Input id="attachment" name="attachment" type="file" accept="image/*,.pdf" />
            <p className="text-xs text-muted-foreground">
              Optional — e.g. a sick certificate. Max 1 MB.
            </p>
          </div>

          {state?.error && <p className="text-sm text-destructive">{state.error}</p>}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Discard
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Submitting…" : "Submit"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
