# PetVet

Clinic-connected virtual vet platform. One repo, two front ends. The full spec is [docs/build-spec.pdf](docs/build-spec.pdf).

| Path | What | Dev URL |
| --- | --- | --- |
| `apps/marketing` | Static public site (Astro): `/`, `/for-clinics`, `/help`, `/legal/*`. The only place Lenis and three.js are allowed. | http://localhost:3000 |
| `apps/app` | The product (Next.js): owner app `/app`, clinic console `/clinic`, admin `/admin`, clinic page `/c/[slug]`, token pages `/share` and `/r`, auth, webhooks and cron under `/api`. | http://localhost:3001 |
| `packages/ui` | Design tokens shared by both apps (`tokens.css`) and the brand mark (`brand/`). Shared components go here. | |
| `packages/core` | Pure domain code with no I/O: statuses, the rules engine with its seed rows, and the owner app's Zod schemas and logic. A future mobile app reuses this. | |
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
pnpm test:e2e    # browser tests, builds the app first; first run: pnpm --filter @repo/app exec playwright install chromium
```

Run one workspace: `pnpm --filter @repo/app dev`.

The browser tests live in `apps/app/e2e` (owner app and admin, phone size) and `apps/app/tests/e2e` (clinic console, desktop size). Run one side with `pnpm test:e2e --project owner-admin` or `--project clinic`.

Environment variables: copy `apps/app/.env.example` to `apps/app/.env.local`. Marketing reads one optional build variable, `PUBLIC_DEMO_ENDPOINT`: the address that receives demo requests as JSON by POST. Without it the booking form works but says that nothing was sent.

## Components

Look in these folders of `apps/app/components` before writing a new one:

| Folder | What goes there |
| --- | --- |
| `ui/` | shadcn controls: input, checkbox, dialog, tabs, sheet, and the button and select of the clinic console |
| `shared/` | Everything more than one area uses: lists, tables, banners, form fields, statuses, and the button and select of the owner app and admin. One file per component |
| `owner/`, `admin/`, `clinic/` | Only what belongs to that area |

When a second area needs a component, move it to `shared/`. Areas never import from each other.

## Sample data

The owner app (`/app`) and admin (`/admin`) run on sample data in memory until `supabase/` exists. So does the sign-in: open http://localhost:3001, pick a person from the Demo box and open the link. Owners, sitters, clinic staff and the platform admin each land in their own area, and a new address starts an owner account. The code for staff is always 123456. The session is a cookie anyone can edit, so do not put this on a public address.

Open one of these in development to see other situations. They replace who is signed in, and open both the owner app and admin:

| Link | What it shows |
| --- | --- |
| `/demo/full` | A busy account, the one Maya Torres signs in to |
| `/demo/new` | An owner's first visit. The sample clinic is "Harbor" |
| `/demo/empty` | An owner with no pets, and a platform with no clinics |
| `/demo/no-clinic`, `/demo/sitter`, `/demo/not-admin` | No linked clinic, a sitter, someone without the admin role |

To connect the database, replace the bodies in `lib/owner` and `lib/admin` (`queries.ts` reads, `service.ts` writes) and `lib/auth/callers.ts`. Most pages and actions stay as they are. The payment, photo and upload ones change once Stripe and storage exist. Search for `shortcut:` to find everything that is still faked.

## Rules

- Code starts in the app that uses it. Move it to `packages/core` when it is pure logic a second client will need, or to `packages/ui` when both apps render it.
- Marketing stays static: no database, auth or secrets. Pages that need data live in `apps/app`. In production the marketing domain forwards `/c/*` to the app.
- The internal package scope is `@repo/*`, so the brand name can change without touching code. The name appears only in user-facing copy and metadata.
- Both frameworks are newer than most examples online. Each app has an `AGENTS.md` that says where its current docs are.
