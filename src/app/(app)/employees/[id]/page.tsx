import { notFound, redirect } from "next/navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { requireOwnEmployeeOrAdmin, requireSession } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { computeComponents, computeDeductions } from "@/lib/domain/payroll";

function initialsFor(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function formatDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

function asNumber(value: unknown) {
  if (typeof value === "object" && value !== null && "toNumber" in value) {
    return Number((value as { toNumber: () => number }).toNumber());
  }
  return Number(value ?? 0);
}

function formatCurrency(value: number | string | null | undefined | unknown) {
  const numeric = asNumber(value ?? 0);
  if (!Number.isFinite(numeric)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(numeric);
}

function renderList(values: Array<string | null | undefined> | null | undefined) {
  const items = (values ?? []).filter((value): value is string => Boolean(value && value.trim()));
  if (!items.length) return "—";
  return items.join(", ");
}

export default async function EmployeeProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireSession();
  const { id } = await params;

  if (session.role === "EMPLOYEE" && session.employeeId !== id) {
    redirect("/profile");
  }

  try {
    await requireOwnEmployeeOrAdmin(id);
  } catch {
    if (session.role === "EMPLOYEE") {
      redirect("/profile");
    }
    throw new Error("Not authorized");
  }

  const employee = await db.employee.findUnique({
    where: { id },
    include: {
      company: true,
      user: true,
      manager: true,
      privateInfo: true,
      resume: true,
      salaryStructures: {
        orderBy: { effectiveFrom: "desc" },
      },
    },
  });

  if (!employee) {
    notFound();
  }

  const isOwnProfile = session.role === "EMPLOYEE" && session.employeeId === employee.id;
  const canViewPrivate = session.role === "ADMIN" || isOwnProfile;
  const canViewSalary = session.role === "ADMIN";
  const name = `${employee.firstName} ${employee.lastName}`;
  const managerName = employee.manager ? `${employee.manager.firstName} ${employee.manager.lastName}` : "—";
  const latestSalary = employee.salaryStructures[0] ?? null;
  const salaryComponents = latestSalary ? computeComponents(asNumber(latestSalary.monthlyWage)) : null;
  const salaryDeductions = salaryComponents ? computeDeductions(salaryComponents.basic) : null;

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
          <Badge variant="secondary">{employee.user?.loginId ?? "—"}</Badge>
          <Badge variant="outline">{employee.company.name}</Badge>
        </div>
      </div>

      <Card>
        <CardContent className="grid gap-4 py-4 md:grid-cols-2 xl:grid-cols-3">
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Email</p>
            <p className="mt-1 text-sm font-medium">{employee.user?.email ?? "—"}</p>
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
          {canViewPrivate ? <TabsTrigger value="private-info">Private Info</TabsTrigger> : null}
          {canViewSalary ? <TabsTrigger value="salary-info">Salary Info</TabsTrigger> : null}
          <TabsTrigger value="security">Security</TabsTrigger>
        </TabsList>

        <TabsContent value="resume" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Resume</CardTitle>
              <CardDescription>Professional profile summary</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h3 className="mb-2 text-sm font-medium text-muted-foreground">About</h3>
                <p className="text-sm leading-6">{employee.resume?.about ?? "—"}</p>
              </div>
              <div>
                <h3 className="mb-2 text-sm font-medium text-muted-foreground">Love about job</h3>
                <p className="text-sm leading-6">{employee.resume?.loveAboutJob ?? "—"}</p>
              </div>
              <div>
                <h3 className="mb-2 text-sm font-medium text-muted-foreground">Hobbies</h3>
                <p className="text-sm leading-6">{renderList(employee.resume?.hobbies)}</p>
              </div>
              <div>
                <h3 className="mb-2 text-sm font-medium text-muted-foreground">Certifications</h3>
                <p className="text-sm leading-6">{renderList(employee.resume?.certifications)}</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {canViewPrivate ? (
          <TabsContent value="private-info" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Private Info</CardTitle>
                <CardDescription>Personal and banking information</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-2">
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Date of birth</p>
                  <p className="mt-1 text-sm font-medium">{formatDate(employee.privateInfo?.dateOfBirth)}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Residing address</p>
                  <p className="mt-1 text-sm font-medium">{employee.privateInfo?.residingAddress ?? "—"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Nationality</p>
                  <p className="mt-1 text-sm font-medium">{employee.privateInfo?.nationality ?? "—"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Personal email</p>
                  <p className="mt-1 text-sm font-medium">{employee.privateInfo?.personalEmail ?? "—"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Gender</p>
                  <p className="mt-1 text-sm font-medium">{employee.privateInfo?.gender ?? "—"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Marital status</p>
                  <p className="mt-1 text-sm font-medium">{employee.privateInfo?.maritalStatus ?? "—"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Date of joining</p>
                  <p className="mt-1 text-sm font-medium">{formatDate(employee.privateInfo?.dateOfJoining)}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Account number</p>
                  <p className="mt-1 text-sm font-medium">{employee.privateInfo?.accountNumber ?? "—"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Bank name</p>
                  <p className="mt-1 text-sm font-medium">{employee.privateInfo?.bankName ?? "—"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">IFSC</p>
                  <p className="mt-1 text-sm font-medium">{employee.privateInfo?.ifsc ?? "—"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">PAN</p>
                  <p className="mt-1 text-sm font-medium">{employee.privateInfo?.panNo ?? "—"}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">UAN</p>
                  <p className="mt-1 text-sm font-medium">{employee.privateInfo?.uanNo ?? "—"}</p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        ) : null}

        {canViewSalary ? (
          <TabsContent value="salary-info" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Salary Info</CardTitle>
                <CardDescription>Computed from the current payroll structure</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-2">
                {latestSalary ? (
                  <>
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Monthly wage</p>
                      <p className="mt-1 text-sm font-medium">{formatCurrency(latestSalary.monthlyWage)}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Basic</p>
                      <p className="mt-1 text-sm font-medium">{salaryComponents ? formatCurrency(salaryComponents.basic) : "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">HRA</p>
                      <p className="mt-1 text-sm font-medium">{salaryComponents ? formatCurrency(salaryComponents.hra) : "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Standard</p>
                      <p className="mt-1 text-sm font-medium">{salaryComponents ? formatCurrency(salaryComponents.standard) : "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Bonus</p>
                      <p className="mt-1 text-sm font-medium">{salaryComponents ? formatCurrency(salaryComponents.bonus) : "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">LTA</p>
                      <p className="mt-1 text-sm font-medium">{salaryComponents ? formatCurrency(salaryComponents.lta) : "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Fixed</p>
                      <p className="mt-1 text-sm font-medium">{salaryComponents ? formatCurrency(salaryComponents.fixed) : "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Employee PF</p>
                      <p className="mt-1 text-sm font-medium">{salaryDeductions ? formatCurrency(salaryDeductions.pfEmployee) : "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Professional Tax</p>
                      <p className="mt-1 text-sm font-medium">{salaryDeductions ? formatCurrency(salaryDeductions.professionalTax) : "—"}</p>
                    </div>
                  </>
                ) : (
                  <div className="md:col-span-2">
                    <p className="text-sm text-muted-foreground">No salary record available.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        ) : null}

        <TabsContent value="security" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Security</CardTitle>
              <CardDescription>Account settings</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Role</span>
                <span className="font-medium">{employee.user?.role ?? "—"}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Password change required</span>
                <span className="font-medium">{employee.user?.mustChangePassword ? "Yes" : "No"}</span>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
