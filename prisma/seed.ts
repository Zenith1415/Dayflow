import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { buildLoginId } from "../src/lib/auth/loginId";
import { normalizeDate } from "../src/lib/domain/attendance";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const db = new PrismaClient({ adapter });

const HOLIDAYS_2026: Array<{ date: string; name: string }> = [
  { date: "2026-01-01", name: "New Year" },
  { date: "2026-01-14", name: "Kite Festival" },
  { date: "2026-01-26", name: "Republic Day" },
  { date: "2026-08-15", name: "Independence Day" },
  { date: "2026-08-28", name: "Rakhi" },
  { date: "2026-10-02", name: "Gandhi Jayanti" },
  { date: "2026-10-20", name: "Dhuleti" },
  { date: "2026-11-08", name: "Diwali" },
  { date: "2026-11-10", name: "Bhai Duj" },
];

async function main() {
  const company = await db.company.upsert({
    where: { id: "seed-company-odoo-india" },
    update: {},
    create: {
      id: "seed-company-odoo-india",
      name: "Odoo India",
      codePrefix: "OI",
    },
  });

  await db.publicHoliday.createMany({
    data: HOLIDAYS_2026.map((h) => ({
      companyId: company.id,
      date: new Date(h.date),
      name: h.name,
    })),
    skipDuplicates: true,
  });

  const joiningYear = 2026;

  async function seedUser(opts: {
    serialNo: number;
    firstName: string;
    lastName: string;
    role: "ADMIN" | "EMPLOYEE";
    password: string;
    jobPosition: string;
    department: string;
  }) {
    // Fixed serials, never a live count: deriving the serial from the current
    // employee count changes the generated Login ID on every re-run, so the
    // upsert below would miss and duplicate the whole cast each time.
    const { serialNo } = opts;
    const loginId = buildLoginId(company.codePrefix, opts.firstName, opts.lastName, joiningYear, serialNo);
    const passwordHash = await bcrypt.hash(opts.password, 10);

    const user = await db.user.upsert({
      where: { loginId },
      update: {},
      create: {
        loginId,
        role: opts.role,
        passwordHash,
        mustChangePassword: false,
      },
    });

    const employee = await db.employee.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        companyId: company.id,
        userId: user.id,
        firstName: opts.firstName,
        lastName: opts.lastName,
        jobPosition: opts.jobPosition,
        department: opts.department,
        joiningYear,
        serialNo,
      },
    });

    return { user, employee, loginId };
  }

  const admin = await seedUser({
    serialNo: 1,
    firstName: "Asha",
    lastName: "Rao",
    role: "ADMIN",
    password: "Admin@123",
    jobPosition: "HR Manager",
    department: "Human Resources",
  });

  const john = await seedUser({
    serialNo: 2,
    firstName: "John",
    lastName: "Doe",
    role: "EMPLOYEE",
    password: "Employee@123",
    jobPosition: "Software Engineer",
    department: "Engineering",
  });

  const priya = await seedUser({
    serialNo: 3,
    firstName: "Priya",
    lastName: "Singh",
    role: "EMPLOYEE",
    password: "Employee@123",
    jobPosition: "Product Designer",
    department: "Design",
  });

  const rahul = await seedUser({
    serialNo: 4,
    firstName: "Rahul",
    lastName: "Mehta",
    role: "EMPLOYEE",
    password: "Employee@123",
    jobPosition: "QA Engineer",
    department: "Engineering",
  });

  // Re-runnable: the seed is re-run against the shared DB during demo prep, so
  // every write below is idempotent rather than additive.
  const existingSalary = await db.salaryStructure.findFirst({
    where: { employeeId: john.employee.id },
  });
  if (!existingSalary) {
    await db.salaryStructure.create({
      data: {
        employeeId: john.employee.id,
        monthlyWage: 50000,
        effectiveFrom: new Date("2026-01-01"),
      },
    });
  }

  // Allocations for every employee in the company, including any created
  // through the admin UI after the initial seed - otherwise their Time Off
  // page has no balances to draw down.
  const year = 2026;
  const allEmployees = await db.employee.findMany({
    where: { companyId: company.id },
    select: { id: true },
  });
  await db.leaveAllocation.createMany({
    data: allEmployees.flatMap((emp) => [
      { employeeId: emp.id, year, type: "PAID" as const, allocatedDays: 24 },
      { employeeId: emp.id, year, type: "SICK" as const, allocatedDays: 7 },
      { employeeId: emp.id, year, type: "UNPAID" as const, allocatedDays: 0 },
    ]),
    skipDuplicates: true,
  });

  // Midnight UTC, not local midnight: Prisma @db.Date truncates to the UTC
  // calendar day, so local midnight in a UTC+X zone lands on the previous day.
  const today = normalizeDate(new Date());
  await db.attendanceRecord.upsert({
    where: { employeeId_date: { employeeId: john.employee.id, date: today } },
    update: {},
    create: {
      employeeId: john.employee.id,
      date: today,
      checkInAt: new Date(new Date().setHours(9, 15, 0, 0)),
      status: "PRESENT",
      source: "SELF",
    },
  });

  // One pending request so the admin has something to approve live in the demo.
  const existingRequest = await db.leaveRequest.findFirst({
    where: { employeeId: priya.employee.id, status: "PENDING" },
  });
  if (!existingRequest) {
    await db.leaveRequest.create({
      data: {
        employeeId: priya.employee.id,
        type: "PAID",
        startDate: new Date("2026-08-25"),
        endDate: new Date("2026-08-26"),
        days: 2,
        description: "Family function",
        status: "PENDING",
      },
    });
  }

  console.log("Seed complete:");
  console.log(`  Admin  -> loginId=${admin.loginId} password=Admin@123`);
  console.log(`  John   -> loginId=${john.loginId} password=Employee@123`);
  console.log(`  Priya  -> loginId=${priya.loginId} password=Employee@123`);
  console.log(`  Rahul  -> loginId=${rahul.loginId} password=Employee@123`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
