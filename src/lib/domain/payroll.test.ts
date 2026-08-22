import { describe, it, expect } from "vitest";
import { computeComponents, computeDeductions } from "./payroll";

describe("payroll computeComponents", () => {
  it("computeComponents(50000) produces expected components", () => {
    const comps = computeComponents(50000);
    expect(comps.basic).toBe(25000);
    expect(comps.hra).toBe(12500);
    expect(comps.standard).toBeCloseTo(4167.5, 2);
    expect(comps.bonus).toBeCloseTo(2082.5, 2);
    expect(comps.lta).toBeCloseTo(2082.5, 2);
    // fixed is the remaining amount
    const sum = comps.basic + comps.hra + comps.standard + comps.bonus + comps.lta + comps.fixed;
    expect(sum).toBeCloseTo(50000, 2);
  });

  it("zero wage case returns zeros", () => {
    const comps = computeComponents(0);
    expect(comps.basic).toBe(0);
    expect(comps.hra).toBe(0);
    expect(comps.standard).toBe(0);
    expect(comps.bonus).toBe(0);
    expect(comps.lta).toBe(0);
    expect(comps.fixed).toBe(0);
  });

  it("negative wage is rejected", () => {
    expect(() => computeComponents(-100)).toThrow();
  });
});

describe("payroll computeDeductions", () => {
  it("computeDeductions(25000) gives expected PF and tax", () => {
    const d = computeDeductions(25000);
    expect(d.pfEmployee).toBe(3000);
    expect(d.pfEmployer).toBe(3000);
    expect(d.professionalTax).toBe(200);
  });

  it("negative basic is rejected", () => {
    expect(() => computeDeductions(-1)).toThrow();
  });
});
