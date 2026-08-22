import { redirect } from "next/navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { requireSession } from "@/lib/auth/guards";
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

function formatDate(value: Date | string | null | undefined) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric" }).format(date);
}

function toLines(value: string | string[] | null | undefined) {
  if (!value) return "";
  if (Array.isArray(value)) return value.join(", ");
  return value;
}

async function updateOwnResume(formData: FormData) {
  "use server";
  const session = await requireSession();
  if (!session.employeeId) redirect("/login");

  const employeeId = session.employeeId;
  const about = String(formData.get("about") ?? "");
  const loveAboutJob = String(formData.get("loveAboutJob") ?? "");
  const hobbies = String(formData.get("hobbies") ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const certifications = String(formData.get("certifications") ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  await db.employeeResume.upsert({
    where: { employeeId },
    update: {
      about,
      loveAboutJob,
      hobbies,
      certifications,
    },
    create: {
      employeeId,
      about,
      loveAboutJob,
      hobbies,
      certifications,
    },
  });

  redirect("/profile");
}

async function updateOwnPrivateInfo(formData: FormData) {
  "use server";
  const session = await requireSession();
  if (!session.employeeId) redirect("/login");

  const employeeId = session.employeeId;
  const residingAddress = String(formData.get("residingAddress") ?? "");

  await db.employeePrivateInfo.upsert({
    where: { employeeId },
    update: {
      residingAddress: residingAddress || null,
    },
    create: {
      employeeId,
      residingAddress: residingAddress || null,
    },
  });

  redirect("/profile");
}

async function updateOwnAccountInfo(formData: FormData) {
  "use server";
  const session = await requireSession();
  if (!session.employeeId) redirect("/login");

  const mobile = String(formData.get("mobile") ?? "").trim();
  const location = String(formData.get("location") ?? "").trim();
  const avatarBase64 = String(formData.get("avatarBase64") ?? "").trim();

  await db.employee.update({
    where: { id: session.employeeId },
    data: {
      mobile: mobile || null,
      location: location || null,
      avatarBase64: avatarBase64 || null,
    },
  });

  redirect("/profile");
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
  const canViewSalary = session.role === "ADMIN";
  const latestSalary = employee.salaryStructures[0] ?? null;
  const salaryComponents = latestSalary ? computeComponents(Number(latestSalary.monthlyWage ?? 0)) : null;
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
              <form action={updateOwnResume} className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-sm font-medium">About</label>
                    <Textarea name="about" defaultValue={employee.resume?.about ?? ""} placeholder="A brief summary" rows={5} />
                  </div>
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-sm font-medium">Love about job</label>
                    <Textarea name="loveAboutJob" defaultValue={employee.resume?.loveAboutJob ?? ""} placeholder="What do you enjoy about your work?" rows={4} />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium">Hobbies</label>
                    <Input name="hobbies" defaultValue={toLines(employee.resume?.hobbies)} placeholder="Reading, hiking, travel" />
                  </div>
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-sm font-medium">Certifications</label>
                    <Input name="certifications" defaultValue={toLines(employee.resume?.certifications)} placeholder="PMP, SHRM, AWS" />
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button type="submit">Save Resume</Button>
                </div>
              </form>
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
              <form action={updateOwnPrivateInfo} className="space-y-4">
                <div className="grid gap-4 md:grid-cols-1">
                  <div>
                    <label className="mb-1 block text-sm font-medium">Residing address</label>
                    <Input name="residingAddress" defaultValue={employee.privateInfo?.residingAddress ?? ""} />
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button type="submit">Save Private Info</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {canViewSalary ? (
          <TabsContent value="salary-info" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Salary Info</CardTitle>
                <CardDescription>Your current payroll structure</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-2">
                {latestSalary ? (
                  <>
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Monthly wage</p>
                      <p className="mt-1 text-sm font-medium">{new Intl.NumberFormat("en-US", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(latestSalary.monthlyWage ?? 0))}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Basic</p>
                      <p className="mt-1 text-sm font-medium">{salaryComponents ? new Intl.NumberFormat("en-US", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(salaryComponents.basic) : "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">HRA</p>
                      <p className="mt-1 text-sm font-medium">{salaryComponents ? new Intl.NumberFormat("en-US", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(salaryComponents.hra) : "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Standard</p>
                      <p className="mt-1 text-sm font-medium">{salaryComponents ? new Intl.NumberFormat("en-US", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(salaryComponents.standard) : "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Bonus</p>
                      <p className="mt-1 text-sm font-medium">{salaryComponents ? new Intl.NumberFormat("en-US", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(salaryComponents.bonus) : "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">LTA</p>
                      <p className="mt-1 text-sm font-medium">{salaryComponents ? new Intl.NumberFormat("en-US", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(salaryComponents.lta) : "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Fixed</p>
                      <p className="mt-1 text-sm font-medium">{salaryComponents ? new Intl.NumberFormat("en-US", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(salaryComponents.fixed) : "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Employee PF</p>
                      <p className="mt-1 text-sm font-medium">{salaryDeductions ? new Intl.NumberFormat("en-US", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(salaryDeductions.pfEmployee) : "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Professional Tax</p>
                      <p className="mt-1 text-sm font-medium">{salaryDeductions ? new Intl.NumberFormat("en-US", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(salaryDeductions.professionalTax) : "—"}</p>
                    </div>
                  </>
                ) : (
                  <div className="md:col-span-2 text-sm text-muted-foreground">No salary record available.</div>
                )}
              </CardContent>
            </Card>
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
              <form action={updateOwnAccountInfo} className="space-y-4 rounded-lg border p-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium">Mobile</label>
                    <Input name="mobile" defaultValue={employee.mobile ?? ""} placeholder="+91 98765 43210" />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium">Location</label>
                    <Input name="location" defaultValue={employee.location ?? ""} placeholder="Bengaluru" />
                  </div>
                  <div className="md:col-span-2">
                    <label className="mb-1 block text-sm font-medium">Avatar data URL or image URL</label>
                    <Input name="avatarBase64" defaultValue={employee.avatarBase64 ?? ""} placeholder="data:image/png;base64,..." />
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button type="submit">Save Account Info</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
