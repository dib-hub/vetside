# Repo rules

## Where code goes

- Start in the app that uses it: `apps/app/lib`, `apps/app/components`, `apps/marketing/src`.
- Move it to `packages/core` when it is pure logic a second client (a mobile app, the admin test bench) will need: the rules engine, Zod schemas, status lists, generated database types. Nothing in `core` may import Next.js, React or a Supabase client, or read an environment variable.
- Move it to `packages/ui` when both apps render it.
- Do not create a new package or a new app without being asked. Three uses in two apps is the bar for sharing; one use is not.
- Marketing stays static: no database calls, no auth, no secrets, no Supabase or Stripe imports. Anything that needs data belongs in `apps/app`.

## Where the backend goes

There is no separate backend service.

| What | Where |
| --- | --- |
| Schema, RLS policies, check constraints, metric views, cron schedules, seed, RLS tests | `supabase/` |
| Server actions | `apps/app/lib/actions/` |
| Webhooks and cron endpoints | `apps/app/app/api/` |
| Server-only clients and integrations | `apps/app/lib/` (`supabase/`, `stripe/`, `daily/`, `email/`, `push/`, `ai/`, `auth/`) |
| Pure logic with no I/O | `packages/core` |

Actions and route handlers stay thin: validate, check the role, then call a plain function in `apps/app/lib/`. A future mobile client cannot call server actions, so the logic must be callable from a route handler too. Do not create `apps/api` until a second client exists.

## Packages and dependencies

- pnpm only. Add a dependency to the workspace that imports it, never to the root: `pnpm --filter @repo/app add <name>`.
- Before adding a dependency, check whether the platform, the framework or an installed package already does the job. Never add one for a few lines of code.
- Use a package from an app by adding `"@repo/<name>": "workspace:*"` to that app's `package.json`. Packages are consumed as TypeScript source; there is no build step.
- Commit `pnpm-lock.yaml` with the change that caused it. Never edit it by hand.
- If an install fails part-way, run `pnpm install` again before diagnosing anything else.

## Naming

- The internal scope is `@repo/*`. The brand name must not appear in package names, import paths, table names, environment variables or token names. It may appear only in user-facing copy and metadata.
- Files and folders: `kebab-case`. React components: `PascalCase` exports in `kebab-case` files. Database: `snake_case`, plural table names.
- Environment variables are listed in `apps/app/.env.example`. Add a new one there in the same change that reads it.

## Git

- Work on a branch; never commit to `main` directly. Commit or push only when asked.
- Branch names are `<area>/<what>` in `kebab-case`. The area is where the work lives: `marketing`, `app`, `core`, `ui`, `db`, or `repo` for tooling, CI and this folder. Examples: `marketing/home-hero`, `app/onboarding`, `db/initial-schema`, `core/rules-engine`.
- One branch does one thing and is short-lived. A change that spans areas takes the area of its main purpose.
- One concern per commit. Subject in the imperative, 72 characters or fewer, no trailing full stop. The body says why, not what.
- Never commit `.env*` files (except `.env.example`), keys, real customer data or anything under `node_modules`, `.next`, `dist` or `.astro`.
- Do not rewrite published history or skip hooks.
- Generated files (`apps/*/AGENTS.md`, `next-env.d.ts`, the lockfile) are edited by their tools, not by hand.

## Definition of done (every feature)

- Typecheck, lint and build pass; every server action validates with Zod.
- An RLS test for each new table, with an allowed and a denied case.
- A Playwright test for the flow; axe reports no serious issue.
- Loading, empty, error and 375px states built.
- Audit log rows written; strings in the i18n files.
