// Shared types — agreed at kickoff, read-only for B/C/D. Schema changes go through A.

export type Role = "ADMIN" | "EMPLOYEE";

export type AttendanceStatus = "PRESENT" | "ABSENT" | "HALF_DAY" | "LEAVE";
export type AttendanceSource = "SELF" | "SYSTEM" | "ADMIN";

export type LeaveType = "PAID" | "SICK" | "UNPAID";
export type LeaveStatus = "PENDING" | "APPROVED" | "REJECTED";

export type EmployeeStatusDot = "PRESENT" | "ON_LEAVE" | "AWAY";

export type EmployeeSummary = {
  id: string;
  loginId: string;
  firstName: string;
  lastName: string;
  jobPosition: string | null;
  avatarBase64: string | null;
  statusDot: EmployeeStatusDot;
};

export type SalaryComponents = {
  basic: number;
  hra: number;
  standard: number;
  bonus: number;
  lta: number;
  fixed: number;
};

export type SalaryDeductions = {
  pfEmployee: number;
  pfEmployer: number;
  professionalTax: number;
};
