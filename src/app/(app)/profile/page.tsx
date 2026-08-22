import { redirect } from "next/navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { requireSession } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { SalaryReadOnly } from "@/app/(app)/employees/[id]/SalaryPanel";
import { AccountInfoForm, PrivateInfoForm, ResumeForm } from "./ProfileForms";

function initialsFor(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function toLines(value: string | string[] | null | undefined) {
  if (!value) return "";
  if (Array.isArray(value)) return value.join(", ");
  return value;
}

export default async function ProfilePage() {
  const session = await requireSession();
  if (!session.employeeId) redirect("/login");

  const employee = await db.employee.findUnique({
    where: { id: session.employeeId },
    include: {
      company: true,
      manager: true,
      user: true,
      privateInfo: true,
      resume: true,
      salaryStructures: {
        orderBy: { effectiveFrom: "desc" },
      },
    },
  });

  if (!employee) {
    redirect("/login");
  }

  const managerName = employee.manager ? `${employee.manager.firstName} ${employee.manager.lastName}` : "—";
  const name = `${employee.firstName} ${employee.lastName}`;
  // Everyone may see their OWN pay - this is their own profile. Setting it
  // stays HR-only; there is no write path from this page at all.
  const canViewSalary = true;
  const latestSalary = employee.salaryStructures[0] ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border bg-card p-6 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          <Avatar size="lg" className="h-16 w-16">
            {employee.avatarBase64 ? <AvatarImage src={employee.avatarBase64} alt={name} /> : null}
            <AvatarFallback className="text-lg">{initialsFor(name)}</AvatarFallback>
          </Avatar>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{name}</h1>
            <p className="text-sm text-muted-foreground">{employee.jobPosition ?? "—"}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-sm text-muted-foreground">
          <Badge variant="secondary">{employee.user.loginId}</Badge>
          <Badge variant="outline">{employee.company.name}</Badge>
        </div>
      </div>

      <Card>
        <CardContent className="grid gap-4 py-4 md:grid-cols-2 xl:grid-cols-3">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Email</p>
            <p className="mt-1 text-sm font-medium">{employee.user.email ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Mobile</p>
            <p className="mt-1 text-sm font-medium">{employee.mobile ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Company</p>
            <p className="mt-1 text-sm font-medium">{employee.company.name}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Department</p>
            <p className="mt-1 text-sm font-medium">{employee.department ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Manager</p>
            <p className="mt-1 text-sm font-medium">{managerName}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Location</p>
            <p className="mt-1 text-sm font-medium">{employee.location ?? "—"}</p>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="resume" className="space-y-4">
        <TabsList>
          <TabsTrigger value="resume">Resume</TabsTrigger>
          <TabsTrigger value="private-info">Private Info</TabsTrigger>
          {canViewSalary ? <TabsTrigger value="salary-info">Salary Info</TabsTrigger> : null}
          <TabsTrigger value="security">Security</TabsTrigger>
        </TabsList>

        <TabsContent value="resume" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Resume</CardTitle>
              <CardDescription>Update your resume details</CardDescription>
            </CardHeader>
            <CardContent>
              <ResumeForm
                about={employee.resume?.about ?? ""}
                loveAboutJob={employee.resume?.loveAboutJob ?? ""}
                hobbies={toLines(employee.resume?.hobbies)}
                certifications={toLines(employee.resume?.certifications)}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="private-info" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Private Info</CardTitle>
              <CardDescription>Update your personal and banking information</CardDescription>
            </CardHeader>
            <CardContent>
              <PrivateInfoForm
                residingAddress={employee.privateInfo?.residingAddress ?? ""}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {canViewSalary ? (
          <TabsContent value="salary-info" className="space-y-4">
            <SalaryReadOnly
              monthlyWage={latestSalary ? Number(latestSalary.monthlyWage ?? 0) : null}
              effectiveFrom={
                latestSalary ? latestSalary.effectiveFrom.toISOString().slice(0, 10) : null
              }
            />
          </TabsContent>
        ) : null}

        <TabsContent value="security" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Security</CardTitle>
              <CardDescription>Account security and login state</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Role</span>
                <span className="font-medium">{employee.user.role}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Password change required</span>
                <span className="font-medium">{employee.user.mustChangePassword ? "Yes" : "No"}</span>
              </div>
              <AccountInfoForm
                mobile={employee.mobile ?? ""}
                location={employee.location ?? ""}
                avatarBase64={employee.avatarBase64 ?? ""}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
