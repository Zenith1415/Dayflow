import { describe, expect, it } from "vitest";
import { credentialWhere } from "./credentials";

describe("credentialWhere", () => {
  it("matches on login ID — the primary credential", () => {
    const where = credentialWhere("OIJODO20260002");
    expect(where.OR).toContainEqual({ loginId: "OIJODO20260002" });
  });

  it("still allows email as a secondary path", () => {
    const where = credentialWhere("asha@odoo.test");
    expect(where.OR).toContainEqual({ email: "asha@odoo.test" });
  });

  it("lower-cases only the email branch, never the login ID", () => {
    // Login IDs are generated uppercase; lower-casing them would match nothing.
    const where = credentialWhere("OIJODO20260002");
    expect(where.OR[0]).toEqual({ loginId: "OIJODO20260002" });
    expect(where.OR[1]).toEqual({ email: "oijodo20260002" });
  });

  it("trims surrounding whitespace", () => {
    expect(credentialWhere("  OIJODO20260002  ").OR[0]).toEqual({
      loginId: "OIJODO20260002",
    });
  });

  it("always offers both branches, so neither credential path can be dropped", () => {
    expect(credentialWhere("anything").OR).toHaveLength(2);
  });
});
