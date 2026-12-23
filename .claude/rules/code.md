# Programming rules

## Size of a change

- Solve the task with the least new code that fully solves it. No options, wrappers, config or abstractions nobody asked for.
- Read the callers before changing a function. Fix a bug at its root, once, in the shared code.
- Finish every part the change needs: callers, tests, fixtures, types, i18n keys.

## TypeScript

- `strict` is on and stays on. No `any`. No `@ts-ignore`; use `@ts-expect-error` with a reason when there is no other way.
- No `as` casts on data from outside the program. Parse it with Zod and use the inferred type.
- No non-null `!` unless the line above proves the value exists.
- Prefer named exports. Use a default export only where the framework requires one (pages, layouts, config files).
- Derive types from the source: `z.infer` for schemas, the generated Supabase types for rows, `Status<"visit">` from `@repo/core` for statuses. Do not retype them by hand.

## Validation and errors

- Validate at every trust boundary: server actions, route handlers, webhooks, URL params, file uploads, AI output. One Zod schema per shape, shared by client and server.
- Uploads are checked by file signature, not extension.
- Never swallow an error. Handle it where something useful can be done; otherwise let it surface.
- Server actions return a typed result (`{ ok: true, data }` or `{ ok: false, error: <i18n key> }`); they do not throw for expected failures.
- Error messages shown to users are i18n keys that say what happened and what to do next.

## Money, time and identifiers

- Money is an integer number of cents plus a currency code. Never a float, never a bare number.
- Times are stored and passed as UTC. Convert to a time zone only at display, and show the zone.
- Ids are UUIDs. Tokens for share and referral links are 32 random bytes, stored hashed.

## Comments and naming

- Comment only the why the code cannot show, in one line. No comments that restate the code.
- A known limit is marked `// shortcut: <the limit>, <when to upgrade>`.
- Names say what a thing is in the domain's words (visit, intake, estimate, follow-up), matching the spec.

## Tests

- Vitest for pure logic. The rules engine has one test per seed row plus the edge cases listed on spec page 7.
- Playwright for flows, one spec per core flow (spec page 6).
- New non-trivial logic (a branch, a parser, money, security) ships with at least one test. Trivial changes need none.
- Never weaken or delete a test to make a change pass. If a test is wrong, say why in the change.

## Security

- The Supabase secret key, Stripe secret key and every other secret are read only in server-only modules.
- Never log personal data, record contents, tokens or AI prompt content. Logs keep ids, statuses and timings.
- Webhooks verify signatures and are idempotent on the provider's event id.
