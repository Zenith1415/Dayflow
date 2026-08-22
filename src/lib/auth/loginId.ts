import { db } from "@/lib/db";

function initials(name: string, count: number) {
  return name.replace(/[^a-zA-Z]/g, "").toUpperCase().slice(0, count).padEnd(count, "X");
}

/**
 * OI + first two letters of first/last name + joining year + 4-digit serial.
 * Serial is scoped to (companyId, joiningYear) via the Employee unique constraint.
 */
export function buildLoginId(
  codePrefix: string,
  firstName: string,
  lastName: string,
  joiningYear: number,
  serialNo: number
) {
  const serial = String(serialNo).padStart(4, "0");
  return `${codePrefix}${initials(firstName, 2)}${initials(lastName, 2)}${joiningYear}${serial}`;
}

export async function nextSerialNo(companyId: string, joiningYear: number) {
  const count = await db.employee.count({
    where: { companyId, joiningYear },
  });
  return count + 1;
}

export async function generateLoginId(
  companyId: string,
  codePrefix: string,
  firstName: string,
  lastName: string,
  joiningYear: number
) {
  const serialNo = await nextSerialNo(companyId, joiningYear);
  return {
    loginId: buildLoginId(codePrefix, firstName, lastName, joiningYear, serialNo),
    serialNo,
  };
}
