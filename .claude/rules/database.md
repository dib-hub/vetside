---
paths:
  - "supabase/**"
---

# Database rules (supabase/)

- Schema changes are migrations in git. Never change a database by hand, and never edit a migration that has already been applied; add a new one.
- Every table has `id uuid`, `created_at` and `updated_at`. Money is integer cents plus `currency`. Times are `timestamptz` in UTC.
- Row-level security is enabled in the same migration that creates the table, with its policies. A table without policies does not merge.
- Each new table gets an RLS test in `supabase/tests/` with an allowed case and a denied case.
- Policies follow spec page 2: clinic rows through `clinic_members` (writes also check role); household rows through `household_members` (sitters see the care card only); pets visible to a clinic only through an active `patient_link` with a `records_share` consent.
- Status columns have check constraints listing exactly the values in `STATUS` in `packages/core/src/index.ts`. Change both in the same commit.
- `audit_log` is insert-only through a security-definer function. No update or delete policy, ever.
- `rules` and `red_flags`: read for signed-in users, write for platform admin only. A rule edit is a new version row with effective dates, not an update.
- Double booking is prevented by a partial unique index on `(vet_id, starts_at)` for active statuses, not by application code.
- Dashboard metrics are SQL views, one per metric, so tiles, reports and CSV exports share numbers.
- Seed data contains only the verified rule rows from spec page 7 and synthetic demo data. Never real customer data.
- A destructive migration (drop, type change, data rewrite) states in a comment what is lost and how to roll back.
- Storage buckets are private except `clinic-public`.
