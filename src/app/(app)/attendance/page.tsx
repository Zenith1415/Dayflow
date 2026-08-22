import { requireSession } from "@/lib/auth/guards";
import { EmployeeAttendanceView } from "./EmployeeAttendanceView";
import { AdminAttendanceView } from "./AdminAttendanceView";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Users, UserCheck } from "lucide-react";

export default async function AttendancePage() {
  const session = await requireSession();

  if (session.role === "ADMIN") {
    return (
      <div className="space-y-6">
        {session.employeeId ? (
          <Tabs defaultValue="admin" className="w-full">
            <div className="flex items-center justify-between pb-2 border-b">
              <TabsList className="grid w-[260px] grid-cols-2">
                <TabsTrigger value="admin" className="flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5" />
                  <span>Company</span>
                </TabsTrigger>
                <TabsTrigger value="my-attendance" className="flex items-center gap-1.5">
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>My View</span>
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="admin" className="mt-4">
              <AdminAttendanceView />
            </TabsContent>

            <TabsContent value="my-attendance" className="mt-4">
              <EmployeeAttendanceView employeeId={session.employeeId} />
            </TabsContent>
          </Tabs>
        ) : (
          <AdminAttendanceView />
        )}
      </div>
    );
  }

  if (!session.employeeId) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        No employee profile linked to this user account.
      </div>
    );
  }

  return <EmployeeAttendanceView employeeId={session.employeeId} />;
}
