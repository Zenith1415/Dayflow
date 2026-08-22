# Dayflow HRMS

Every workday, perfectly aligned.

An 8-hour, 4-contributor sprint build. `CLAUDE.md` (untracked, local to each machine — see
`.gitignore`) is the full source of truth: spec, decisions, ownership map, schema, and the
progress tracker.

## Getting started

```bash
npm install
cp .env.example .env   # fill in DATABASE_URL (shared Neon URL from the team) and SESSION_SECRET
npx prisma generate
npm run dev
```

Seeded accounts (after `npx prisma db seed`, run once by whoever owns migrations):

| Role | Login ID | Password |
|---|---|---|
| Admin | `OIASRA20260001` | `Admin@123` |
| Employee | `OIJODO20260002` | `Employee@123` |

## Scripts

- `npm run dev` — start the app
- `npm run typecheck` — `tsc --noEmit`
- `npm run test` — `vitest run`
- `npx prisma migrate dev` — apply schema changes (schema is frozen after the first
  migration — see `CLAUDE.md` §7)
