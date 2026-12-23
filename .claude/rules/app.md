---
paths:
  - "apps/app/**"
---

# Product app rules (apps/app)

This is Next.js 16. Its APIs differ from older versions: read the relevant guide in `apps/app/node_modules/next/dist/docs/` before using an API from memory.

## Structure

- Route areas: `/app` (owner), `/clinic` (staff), `/admin` (platform), plus `/c/[slug]`, `/share/[token]`, `/r/[token]`, auth routes and `/api`. Keep each area's components and logic separable; do not import across areas except from `lib/` and `components/shared/`.
- `lib/actions/` holds server actions. `lib/<integration>/` holds server-only clients. `components/ui/` is shadcn; `components/owner/`, `components/clinic/`, `components/shared/` are ours.
- Server Components by default. Add `"use client"` only for interactivity, and keep it on the smallest component that needs it.

## Server actions and route handlers

Every one, in this order:

1. Parse the input with a Zod schema.
2. Check the caller's role against the table on spec page 1.
3. Call a plain function in `lib/` that does the work.
4. Write the `audit_log` row for an important write.
5. Return a typed result.

## Data access

- Use the server Supabase client with the user's session so row-level security applies. The admin client (secret key) is only for webhooks, cron jobs and logged break-glass access, and only in modules that import `server-only`.
- A clinic sees a pet only through an active `patient_link` with a `records_share` consent. Do not work around this in code; fix the policy.
- Signed URLs for storage live 5 minutes.

## Payments

- Payment status changes only in the Stripe webhook. No optimistic UI for money.
- A booking writes the rules decision and the slot hold before payment starts.
- Card details never touch our database.

## AI

- Red flags are checked before any AI call.
- Remove owner name, address, phone and email before every call (`lib/ai/pii.ts`).
- Structured output only, validated with Zod; one retry on schema failure, then the manual path.
- Model ids come from the environment. Logs keep task, model, prompt version, tokens, latency and status, never content.
- Nothing an AI wrote reaches an owner without a staff approval recorded in the database.

## Rules engine

- `decide(input, rules)` is a pure function in `packages/core`. The app loads rule rows and passes them in.
- A vet may choose a stricter path only, with a reason saved.

## Copy and states

- Every visible string is a next-intl key in `messages/`. No string literals in JSX.
- Every screen has loading, empty, error and 375px states. See the `design-system` skill.
- Video visit times always show the time zone, and both zones when they differ.
