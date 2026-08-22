/**
 * Builds the Prisma `where` clause used to look up a user at sign-in.
 *
 * Login ID is the app's PRIMARY credential — employees are created by an admin
 * and get an auto-generated ID like `OIJODO20260001`; most never have an email
 * on record at all. Email is only a secondary convenience for admins who signed
 * their company up.
 *
 * Kept as a pure function (rather than inline in the server action) so the
 * credential contract is unit-testable: a regression here locks every user out
 * of the app, and that failure is otherwise invisible to typecheck and tests.
 */
export function credentialWhere(identifier: string) {
  const trimmed = identifier.trim();
  return {
    OR: [{ loginId: trimmed }, { email: trimmed.toLowerCase() }],
  };
}
