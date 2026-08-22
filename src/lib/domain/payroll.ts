import { SalaryComponents, SalaryDeductions } from "@/lib/types";

function round2(n: number) {
  // Ensure consistent 2-decimal rounding
  return Math.round(n * 100) / 100;
}

export function computeComponents(monthlyWage: number): SalaryComponents {
  if (typeof monthlyWage !== "number" || Number.isNaN(monthlyWage)) {
    throw new Error("monthlyWage must be a number");
  }
  if (monthlyWage < 0) {
    throw new Error("monthlyWage must be non-negative");
  }

  if (monthlyWage === 0) {
    return {
      basic: 0,
      hra: 0,
      standard: 0,
      bonus: 0,
      lta: 0,
      fixed: 0,
    };
  }

  const basicRaw = monthlyWage * 0.5;
  const hraRaw = basicRaw * 0.5;
  const standardRaw = basicRaw * 0.1667;
  const bonusRaw = basicRaw * 0.0833;
  const ltaRaw = basicRaw * 0.0833;

  const basic = round2(basicRaw);
  const hra = round2(hraRaw);
  const standard = round2(standardRaw);
  const bonus = round2(bonusRaw);
  const lta = round2(ltaRaw);

  const othersSum = round2(basic + hra + standard + bonus + lta);
  const fixedRaw = monthlyWage - othersSum;
  const fixed = round2(fixedRaw);

  // Ensure we did not overshoot due to rounding
  if (fixed < 0) {
    throw new Error("Computed salary components exceed the monthly wage");
  }

  // Final sanity: sum of components should not exceed wage (allow minor rounding tolerance)
  const total = round2(basic + hra + standard + bonus + lta + fixed);
  if (total - monthlyWage > 0.001) {
    throw new Error("Sum of components exceeds monthly wage after rounding");
  }

  return {
    basic,
    hra,
    standard,
    bonus,
    lta,
    fixed,
  };
}

export function computeDeductions(basic: number): SalaryDeductions {
  if (typeof basic !== "number" || Number.isNaN(basic)) {
    throw new Error("basic must be a number");
  }
  if (basic < 0) {
    throw new Error("basic must be non-negative");
  }

  const pfEmployee = round2(basic * 0.12);
  const pfEmployer = round2(basic * 0.12);
  const professionalTax = 200;

  return {
    pfEmployee,
    pfEmployer,
    professionalTax,
  };
}
