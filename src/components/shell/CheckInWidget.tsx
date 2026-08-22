"use client";

import { useEffect, useState, useTransition } from "react";
import {
  getTodayAttendanceState,
  checkInAction,
  checkOutAction,
  type AttendanceState,
} from "@/app/(app)/attendance/actions";
import { Button } from "@/components/ui/button";
import { LogIn, LogOut, Loader2 } from "lucide-react";

export function CheckInWidget() {
  const [state, setState] = useState<AttendanceState | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let isMounted = true;
    getTodayAttendanceState()
      .then((data) => {
        if (isMounted) {
          setState(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (isMounted) setLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const handleCheckIn = () => {
    startTransition(async () => {
      try {
        const res = await checkInAction();
        if (res.success) {
          const fresh = await getTodayAttendanceState();
          setState(fresh);
        }
      } catch (err) {
        console.error("Check in failed:", err);
      }
    });
  };

  const handleCheckOut = () => {
    startTransition(async () => {
      try {
        const res = await checkOutAction();
        if (res.success) {
          const fresh = await getTodayAttendanceState();
          setState(fresh);
        }
      } catch (err) {
        console.error("Check out failed:", err);
      }
    });
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        <span>Loading...</span>
      </div>
    );
  }

  if (!state) {
    return null;
  }

  const isCheckedIn = state.isCheckedIn;
  const isCheckedOut = state.isCheckedOut;

  return (
    <div className="flex items-center gap-3 bg-card/60 backdrop-blur-sm border border-border/80 px-3 py-1.5 rounded-full shadow-xs">
      {/* Live Status Dot */}
      <div className="flex items-center gap-1.5">
        <span className="relative flex h-2.5 w-2.5 items-center justify-center">
          {isCheckedIn ? (
            <>
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
            </>
          ) : isCheckedOut ? (
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-slate-400" />
          ) : (
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500" />
          )}
        </span>

        {/* Live Status Text */}
        <span className="text-xs font-medium text-foreground">
          {isCheckedIn ? (
            <>Since <span className="font-semibold">{state.formattedCheckInTime}</span></>
          ) : isCheckedOut ? (
            <span className="text-muted-foreground">Checked Out</span>
          ) : (
            <span className="text-muted-foreground">Not Checked In</span>
          )}
        </span>
      </div>

      {/* Action Button */}
      {!isCheckedOut && (
        <Button
          size="sm"
          variant={isCheckedIn ? "outline" : "default"}
          onClick={isCheckedIn ? handleCheckOut : handleCheckIn}
          disabled={isPending}
          // Always black text: the widget sits on the navy header, where the
          // outline variant's inherited foreground would otherwise render
          // near-invisible cream-on-cream against the pill background.
          className="h-7 rounded-full bg-background px-2.5 text-xs !text-black hover:bg-background/85"
        >
          {isPending ? (
            <Loader2 className="h-3 w-3 animate-spin mr-1" />
          ) : isCheckedIn ? (
            <LogOut className="h-3 w-3 mr-1" />
          ) : (
            <LogIn className="h-3 w-3 mr-1" />
          )}
          {isCheckedIn ? "Check Out" : "Check In"}
        </Button>
      )}
    </div>
  );
}
