# Vetside

Clinic-connected virtual vet platform. The source of truth is `docs/build-spec.pdf` (8 pages). Read the page for the area you are working on before you write code; this folder summarises rules, not features.

## Map

| Path | What | Stack |
| --- | --- | --- |
| `apps/marketing` | Static public site: `/`, `/for-clinics`, `/help`, `/legal/*` | Astro 7, Tailwind v4 |
| `apps/app` | The product: owner app `/app`, clinic console `/clinic`, admin `/admin`, clinic page `/c/[slug]`, token pages `/share` and `/r`, auth, `/api` | Next.js 16 (App Router), Tailwind v4 |
| `packages/ui` | The design system: `tokens.css` (colour, type, dark mode), `brand/` (the mark); shared components later | CSS |
| `packages/core` | Pure domain code with no I/O: statuses, Zod schemas, the rules engine | TypeScript |
| `supabase/` | Migrations, seed, RLS tests. Not created yet: `pnpm dlx supabase init` at the root | Postgres |
| `docs/` | The build spec | |

Both frameworks are newer than most training data. Follow these before using an API from memory:

@../apps/app/AGENTS.md
@../apps/marketing/AGENTS.md

## Commands

Run from the repo root with pnpm. Never use npm or yarn.

```
pnpm dev          # marketing on :3000, app on :3001
pnpm lint
pnpm typecheck
pnpm build
pnpm --filter @repo/app dev    # one workspace
```

A change is not done until `pnpm lint`, `pnpm typecheck` and `pnpm build` pass. If you did not run one of them, say so; never report a check you did not run.

## Product rules (from the spec, non-negotiable)

1. AI prepares, a human approves. No AI text reaches an owner without a staff click.
2. Red flags are fixed rules, checked before any AI call.
3. Legal rules are data rows, not code. An unknown or stale rule means the strictest path.
4. Row-level security on every table. The secret key never reaches the browser.
5. Every important write adds an `audit_log` row (who, what, before, after).
6. No hard-coded copy: every string is an i18n key.
7. Every screen ships with loading, empty, error and 375px mobile states.

## What else is in this folder

| File | Loaded | Covers |
| --- | --- | --- |
| `rules/repo.md` | Always | Where code goes, packages, dependencies, naming, git |
| `rules/code.md` | Always | TypeScript, validation, errors, money and time, tests |
| `rules/app.md` | When working in `apps/app` | Server actions, auth, data access, payments, AI, i18n |
| `rules/database.md` | When working in `supabase/` | Migrations, RLS, constraints, audit log |
| `rules/marketing.md` | When working in `apps/marketing` | Static-only rule, performance budgets, motion libraries |
| `rules/ui.md` | When working on any page, component or stylesheet | The design floor: tokens, states, accessibility |
| `skills/design-system` | Before any UI work | The full design system and its review checklist |
| `skills/marketing-motion` | Before any animation, scroll effect or 3D on the marketing site | Techniques, budgets, fallbacks, code patterns |
| `agents/ui-reviewer` | After a UI change | An independent review against the design system |
| `settings.json` | Always | Blocks reading secret files; asks before a push |

Personal overrides go in `.claude/settings.local.json` and `CLAUDE.local.md`; both stay out of git.
