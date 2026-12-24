# PetVet

Clinic-connected virtual vet platform. One repo, two front ends. The full spec is [docs/build-spec.pdf](docs/build-spec.pdf).

| Path | What | Dev URL |
| --- | --- | --- |
| `apps/marketing` | Static public site (Astro): `/`, `/for-clinics`, `/help`, `/legal/*`. The only place Lenis and three.js are allowed. | http://localhost:3000 |
| `apps/app` | The product (Next.js): owner app `/app`, clinic console `/clinic`, admin `/admin`, clinic page `/c/[slug]`, token pages `/share` and `/r`, auth, webhooks and cron under `/api`. | http://localhost:3001 |
| `packages/ui` | Design tokens shared by both apps (`tokens.css`). Shared components go here. | |
| `packages/core` | Pure domain code with no I/O: statuses now; Zod schemas and the rules engine next. A future mobile app reuses this. | |
| `supabase/` | Migrations, seed and RLS tests. Not created yet: run `pnpm dlx supabase init` at the repo root. | |
| `.claude/` | Claude Code setup: project instructions, rules, the `design-system` and `marketing-motion` skills, four third-party design skills, a UI reviewer agent. | |

## Run

Needs Node 24 (what CI uses) and pnpm 10.

```
pnpm install
pnpm dev         # both apps
pnpm lint
pnpm typecheck
pnpm test        # unit tests
pnpm build
pnpm test:e2e    # browser tests against the build; first run: pnpm --filter @repo/app exec playwright install chromium
```

Run one workspace: `pnpm --filter @repo/app dev`.

Environment variables: copy `apps/app/.env.example` to `apps/app/.env.local`. Marketing reads one optional build variable, `PUBLIC_DEMO_URL`: the scheduling page behind "Book a video demo". Without it the page shows a placeholder.

## Rules

- Code starts in the app that uses it. Move it to `packages/core` when it is pure logic a second client will need, or to `packages/ui` when both apps render it.
- Marketing stays static: no database, auth or secrets. Pages that need data live in `apps/app`. In production the marketing domain forwards `/c/*` to the app.
- The internal package scope is `@repo/*`, so the brand name can change without touching code. The name appears only in this README, the root `package.json`, the marketing page title and the app's `messages/` files.
- Both frameworks are newer than most examples online. Each app has an `AGENTS.md` that says where its current docs are.
