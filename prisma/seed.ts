import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { buildLoginId } from "../src/lib/auth/loginId";
import { normalizeDate } from "../src/lib/domain/attendance";
import { DEFAULT_LEAVE_ALLOCATIONS, eachLeaveDay } from "../src/lib/domain/leave";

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
    data: allEmployees.flatMap((emp) =>
      DEFAULT_LEAVE_ALLOCATIONS.map((a) => ({
        employeeId: emp.id,
        year,
        type: a.type,
        allocatedDays: a.allocatedDays,
      }))
    ),
    skipDuplicates: true,
  });

  // ---------------------------------------------------------------------
  // Attendance history
  //
  // Nothing is ever written after TODAY - future attendance is nonsense and
  // it made the demo look broken. We walk the last 30 calendar days, skip
  // weekends and public holidays, and give each person a different pattern so
  // the counters, the status dots and payable days all show real variation.
  // ---------------------------------------------------------------------
  const today = normalizeDate(new Date());
  const holidayRows = await db.publicHoliday.findMany({
    where: { companyId: company.id },
    select: { date: true },
  });
  const holidayKeys = new Set(
    holidayRows.map((h) => normalizeDate(h.date).toISOString().slice(0, 10))
  );

  const workdays: Date[] = [];
  for (let back = 29; back >= 0; back--) {
    const d = new Date(today.getTime());
    d.setUTCDate(d.getUTCDate() - back);
    const dow = d.getUTCDay();
    if (dow === 0 || dow === 6) continue;
    if (holidayKeys.has(d.toISOString().slice(0, 10))) continue;
    workdays.push(d);
  }

  // Local-time construction on purpose: check-in/out are rendered with
  // toLocaleTimeString, so building them as UTC made a 9am shift display as
  // 2:35pm in IST. The DATE column stays UTC-normalized; only these
  // timestamps are wall-clock.
  function at(day: Date, hours: number, minutes: number) {
    return new Date(
      day.getUTCFullYear(),
      day.getUTCMonth(),
      day.getUTCDate(),
      hours,
      minutes
    );
  }

  // index -> what happens that day. Deterministic, so re-seeding is stable.
  type Pattern = (i: number, isToday: boolean) => "PRESENT" | "HALF_DAY" | "ABSENT" | null;

  const patterns: Array<{ employeeId: string; pattern: Pattern }> = [
    {
      // Reliable, and currently checked IN today -> green dot in the grid.
      employeeId: john.employee.id,
      pattern: (i, isToday) => (isToday ? "PRESENT" : i % 9 === 4 ? "ABSENT" : "PRESENT"),
    },
    {
      // Mixed record with a couple of half days.
      employeeId: rahul.employee.id,
      pattern: (i, isToday) =>
        isToday ? "PRESENT" : i % 7 === 2 ? "HALF_DAY" : i % 11 === 5 ? "ABSENT" : "PRESENT",
    },
    {
      // Patchier attendance so "Absent" counters are not always zero.
      employeeId: priya.employee.id,
      pattern: (i, isToday) => (isToday ? null : i % 5 === 1 ? "ABSENT" : "PRESENT"),
    },
    {
      // HR themself, steady.
      employeeId: admin.employee.id,
      pattern: (_i, isToday) => (isToday ? "PRESENT" : "PRESENT"),
    },
  ];

  for (const { employeeId, pattern } of patterns) {
    for (let i = 0; i < workdays.length; i++) {
      const day = workdays[i];
      const isToday = day.getTime() === today.getTime();
      const status = pattern(i, isToday);
      if (status === null) continue;

      // Never clobber a LEAVE row written by an approval.
      const existing = await db.attendanceRecord.findUnique({
        where: { employeeId_date: { employeeId, date: day } },
      });
      if (existing && existing.status === "LEAVE") continue;

      let checkInAt: Date | null = null;
      let checkOutAt: Date | null = null;
      if (status === "PRESENT") {
        checkInAt = at(day, 9, i % 3 === 0 ? 5 : 20);
        // Today's record stays open so the check-out button is live in the demo.
        checkOutAt = isToday ? null : at(day, 18, i % 4 === 0 ? 35 : 10);
      } else if (status === "HALF_DAY") {
        checkInAt = at(day, 9, 30);
        checkOutAt = isToday ? null : at(day, 13, 45);
      }

      await db.attendanceRecord.upsert({
        where: { employeeId_date: { employeeId, date: day } },
        update: { status, checkInAt, checkOutAt, source: "SELF" },
        create: { employeeId, date: day, status, checkInAt, checkOutAt, source: "SELF" },
      });
    }
  }

  // ---------------------------------------------------------------------
  // Leave requests - all dated on or before today, per the same rule.
  // ---------------------------------------------------------------------
  function daysAgo(n: number) {
    const d = new Date(today.getTime());
    d.setUTCDate(d.getUTCDate() - n);
    return d;
  }

  const leaveFixtures = [
    {
      employeeId: priya.employee.id,
      type: "PAID" as const,
      startDate: daysAgo(12),
      endDate: daysAgo(11),
      days: 2,
      description: "Family function",
      status: "APPROVED" as const,
      decidedById: admin.user.id,
    },
    {
      employeeId: rahul.employee.id,
      type: "SICK" as const,
      startDate: daysAgo(5),
      endDate: daysAgo(5),
      days: 1,
      description: "Fever",
      status: "PENDING" as const,
      decidedById: null,
    },
    {
      employeeId: john.employee.id,
      type: "UNPAID" as const,
      startDate: daysAgo(20),
      endDate: daysAgo(20),
      days: 1,
      description: "Personal errand",
      status: "REJECTED" as const,
      decidedById: admin.user.id,
    },
  ];

  for (const fx of leaveFixtures) {
    const already = await db.leaveRequest.findFirst({
      where: { employeeId: fx.employeeId, startDate: fx.startDate, type: fx.type },
    });
    if (already) continue;

    await db.leaveRequest.create({
      data: {
        ...fx,
        decidedAt: fx.status === "PENDING" ? null : daysAgo(1),
      },
    });

    // An approved request must agree with attendance and the balance, exactly
    // as approveLeave() would have left things.
    if (fx.status === "APPROVED") {
      await db.leaveAllocation.updateMany({
        where: { employeeId: fx.employeeId, year, type: fx.type },
        data: { usedDays: { increment: fx.days } },
      });
      for (const day of eachLeaveDay(fx.startDate, fx.endDate, holidayRows)) {
        await db.attendanceRecord.upsert({
          where: { employeeId_date: { employeeId: fx.employeeId, date: day } },
          update: { status: "LEAVE", source: "SYSTEM", checkInAt: null, checkOutAt: null },
          create: { employeeId: fx.employeeId, date: day, status: "LEAVE", source: "SYSTEM" },
        });
      }
    }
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
