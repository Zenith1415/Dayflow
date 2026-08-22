"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { approveLeave, rejectLeave, type TimeOffState } from "./actions";

export function ApprovalButtons({ requestId }: { requestId: string }) {
  const [approveState, approveAction, approving] = useActionState<TimeOffState, FormData>(
    approveLeave,
    null
  );
  const [rejectState, rejectAction, rejecting] = useActionState<TimeOffState, FormData>(
    rejectLeave,
    null
  );
  const error = approveState?.error ?? rejectState?.error;

  return (
    <div className="flex items-center justify-end gap-2">
      {error && <span className="text-xs text-destructive">{error}</span>}
      <form action={approveAction}>
        <input type="hidden" name="requestId" value={requestId} />
        <Button type="submit" size="sm" disabled={approving || rejecting}>
          {approving ? "…" : "Approve"}
        </Button>
      </form>
      <form action={rejectAction}>
        <input type="hidden" name="requestId" value={requestId} />
        <Button type="submit" size="sm" variant="outline" disabled={approving || rejecting}>
          {rejecting ? "…" : "Reject"}
        </Button>
      </form>
    </div>
  );
}
