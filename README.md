# Dayflow HRMS

Every workday, perfectly aligned.

An 8-hour, 4-contributor sprint build. `CLAUDE.md` (untracked, local to each machine — see
`.gitignore`) is the full source of truth: spec, decisions, ownership map, schema, and the
progress tracker.

## Getting started

```bash
npm install
cp .env.example .env   # paste the shared DATABASE_URL + SESSION_SECRET from the team chat
npx prisma generate
npm run dev
```

The database is shared, so it is already migrated and seeded - do **not** run migrations
yourself. Seeded accounts:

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
