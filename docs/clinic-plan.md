# Clinic console: frontend plan

Scope: the screens under `/clinic` in `apps/app`. **Frontend only.** Screens read dummy data from JSON files. The database, sign-in service, payments, video, AI and email are not part of this plan; [Left for the backend](#left-for-the-backend) lists them for whoever builds them.

Source: [build-spec.pdf](build-spec.pdf), mainly pages 1 to 3 and 5. Where this plan fills a gap in the spec, it says so.

## Phases at a glance

| Phase | Screens | Status |
| --- | --- | --- |
| 0. Foundation | Components, translations, tests | Done |
| 1. Access | Console layout, role-based screens, sign-in screens | Done, except the clinic switcher |
| 2. Clinic setup | Onboarding, settings, staff | Done; import and rules steps come in phase 3 |
| 3. Patients | Patient list, patient record, CSV import, rules | |
| 4. Schedule | Today, calendar, availability | Today done |
| 5. Intake and visits | Intake queue, visit workspace, owner summary | |
| 6. Video and payments | Video room, charges, refunds | |
| 7. Continuity of care | VCPR tracker, estimates, follow-ups, referrals | |
| 8. Outreach | Messages, reminders, notifications | |
| 9. Business | Reports, clinic page editor, billing | |
| 10. Final pass | Accessibility, dark mode, whole-console review | |

## How dummy data works

- One JSON file per kind of data in `apps/app/data/clinic/`, using made-up people and pets only.
- `lib/clinic/data.ts` is the only file that reads the JSON. It checks each file with a Zod schema and returns typed data. When the backend is ready, only the function bodies in that file change.
- Field names and statuses follow spec page 3, so the real data will fit.
- The demo clinic's "now" is fixed at Thursday 14 January 2027, 10:35 AM Pacific, in `clinic.json`. Fixed dates keep the board, "days since" and expiry statuses believable every day.
- Actions such as check-in change the screen only. A refresh resets them, and a notice on every page says so.
- Each shortcut the backend must replace is marked `// shortcut:` in the code.

## Roles and access

Four staff roles: `clinic_admin`, `vet`, `nurse`, `front_desk`. "Preview as" in the account menu switches between them without signing in again.

**Act** = can change things. **View** = read only. **–** = not in the sidebar, and the URL shows "Your role can't open this". Cells marked * are our reading where spec page 1 is silent.

| Screen | Clinic admin | Vet | Nurse / tech | Front desk |
| --- | --- | --- | --- | --- |
| Today `/clinic` | View* | Act* | Act* | Act (check-in) |
| Calendar | Act* | View, own time off* | View* | Act |
| Intake | View | Act, approve | Act, approve (decision 1) | – |
| Visit workspace | View | Act, approve and send | Draft notes, plans, estimates | Booking and payment only* |
| Video room | – | Act | –* | – |
| Patients | View | Act | Act | View, no clinical notes* |
| VCPR tracker | View | Act | Act* | –* |
| Follow-ups | Act* | Act* | Act | Act |
| Referrals | View | Act* | Act | –* |
| Reminder protocols | Draft* | Draft, approve | Draft* | –* |
| Messages | Act* | Act* | Act | Act |
| Payments and refunds | Act | –* | –* | Act |
| Reports | Act | –* | –* | – |
| Settings, staff, billing, audit log | Act | Own profile, rules (view)* | Own profile* | Own profile* |

Limits that hold everywhere:

- Only a vet approves an owner summary or a reminder protocol, or changes a rule decision, and only to a stricter path.
- Front desk never edits clinical notes or plans.
- Only a clinic admin changes roles and licenses, and nobody changes their own role.*

`lib/auth/roles.ts` turns this table into named capabilities such as `reports.view`. Screens ask `can(role, "reports.view")` and never compare role names. Every page wraps its content in `<StaffOnly>`, so a forbidden page never renders its data.

**This is not security yet.** The sign-in is a cookie that anyone can change, and the code is always 123456. Real protection needs the backend, so no real data may be shown before then.

## Folder structure

Follows `.claude/rules/repo.md`. Folders are created when a phase needs them.

```
apps/app/
  app/
    (auth)/                       sign-in, sign-in/code, sign-in/two-step, invite/[token], expired
    clinic/
      (console)/                  sidebar layout; the group adds nothing to the URL
        layout.tsx  error.tsx
        page.tsx                  Today
        [...path]/                "not built yet" page for planned screens
        calendar/  intake/  patients/  patients/[id]/  vcpr/  visits/[id]/
        follow-ups/  referrals/  reminders/  messages/  reports/
        settings/                 settings/[section], settings/staff/[id], settings/templates/[id]
      (focus)/                    no sidebar: onboarding/[step], visits/[id]/room
  components/
    ui/                           shadcn, trimmed to the design system
    clinic/                       console only; setup/ holds the forms that settings and onboarding share
    shared/                       used by console and owner app; auth/ holds the sign-in forms
  data/clinic/                    dummy JSON
  lib/
    auth/                         roles.ts, session.ts, idle.ts, schemas.ts
    clinic/                       data.ts, screens.ts, board.ts; setup.ts (sections and steps), setup-schemas.ts (one per form)
    actions/                      auth/, clinic/
  messages/                       en-US.json
  tests/e2e/
```

To build a planned screen: add its `page.tsx`, which takes over from `[...path]`, and remove its `phase` from `lib/clinic/screens.ts`. For a settings section, remove `phase` in `lib/clinic/setup.ts` and add the section to `components/clinic/setup/setup-section.tsx`.

## Done, for every phase

- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` and `pnpm test:e2e` pass.
- Every screen has loading, empty and error states and works at 1280px, 768px and 375px.
- Each role sees only what the access table allows, with a browser test for it.
- All copy is an i18n key. axe reports no issue.
- The `ui-reviewer` agent has checked the change.

---

## Phase 0. Foundation

- [x] shadcn/ui on the existing design tokens, adding components only as screens need them
- [x] next-intl with `messages/en-US.json`; a missing key is a type error
- [x] Vitest, and Playwright with axe, both in CI
- [x] Shared status badge with one colour map, and one layout for empty, error and no-access states

## Phase 1. Access

Data: `invites.json`, `two-step.json`; email and two-step status in `staff.json`. To see each state, open `/invite/demo-open`, `/invite/demo-expired`, `/invite/demo-accepted` and `/expired`. "Lock the console" in the account menu shows the lock screen.

- [x] Console layout: sidebar per role, menu on small screens, account menu
- [x] Access table in code, "no access" page, demo role switch
- [x] Sign-in screens: email link, "check your email", expired link
- [x] Two-step sign-in screens: set up and enter code
- [x] Accept a staff invite
- [x] Idle lock: a warning after 28 minutes without use, locked at 30, in every open tab
- [ ] Clinic switcher, once the dummy data has a second clinic

## Phase 2. Clinic setup

Data: `services.json`, `templates.json`, `audit-log.json`; more fields in `clinic.json` and `staff.json`. Open Settings as Dana Whitfield, or `/clinic/onboarding`. The demo clinic has every required step except the emergency partner, so setup can be finished and published.

- [x] Onboarding checklist with progress: profile, locations and hours, services, staff, payments, ER partner, import, rules, publish. Import and rules say "Not built yet" until phase 3, so publishing does not wait for them
- [x] Settings pages that share the onboarding forms
- [x] Staff list and profile: credentials, licence regions and expiry, species, languages, "Show on clinic page"
- [x] Templates editor
- [x] Audit log with person, item and date filters

## Phase 3. Patients

Data: `patients.json`, `records.json`, `rules.json`. The import and rules pages also complete their onboarding steps; decide then whether publishing requires them.

- [ ] Patient list: search by pet, owner, phone or microchip
- [ ] Patient record: profile, consents, and a timeline labelled by source; unconfirmed items never look like fact
- [ ] CSV import screens: column mapping, dry run, error report, history
- [ ] Rules page: read only, with sources
- [ ] Cmd+K search

## Phase 4. Schedule

Data: `visits.json` (exists; add more days), `availability.json`

- [x] Today: key numbers, needs-attention links, five-column board, vet and location filters, check-in
- [ ] Mark a no-show from the board
- [ ] Calendar: day and week per vet, coloured by mode and also labelled
- [ ] Availability editor and block time
- [ ] Book, reschedule and cancel; dragging also has a button and keyboard way

## Phase 5. Intake and visits

Data: `intakes.json`, `visit-notes.json`, `plans.json`, `rule-decisions.json`

- [ ] Intake queue and detail: Approve, Edit, Ask owner for more
- [ ] Visit workspace in three columns; side columns become tabs at 768px
- [ ] Notes editor and plan builder, with the plan blocked when it breaks the rule limits
- [ ] Rules decision card with "Choose stricter path" and a required reason
- [ ] Owner summary: draft, edit, approve and send, for vets only
- [ ] Record exam and complete visit

## Phase 6. Video and payments

Data: `payments.json`

- [ ] Vet video room layout: a placeholder where the video goes, intake panel, quick notes
- [ ] Payment panel on the visit, and refund dialog for front desk and clinic admin
- [ ] Payment status always reads as "waiting for confirmation" until it is confirmed

## Phase 7. Continuity of care

Data: `vcpr.json`, `estimates.json`, `follow-ups.json`, `referrals.json`

- [ ] VCPR tracker: table, filters, bulk "Send exam reminder"
- [ ] Estimate builder
- [ ] Follow-up board: send template, log call, link visit, close with a reason
- [ ] Referrals: outgoing and incoming tabs, create form, overdue highlight

## Phase 8. Outreach

Data: `threads.json`, `reminder-protocols.json`, `notifications.json`

- [ ] Message inbox: assign to staff, saved replies, photos
- [ ] Reminder protocol builder, 30-day preview, vet approval, queue with Skip
- [ ] Notification bell and settings

## Phase 9. Business

Data: `reports.json`, `subscription.json`

- [ ] Reports with date range and CSV export
- [ ] Clinic page editor: text, photos, FAQ, publish
- [ ] Plan and billing, upgrade card on Starter, past-due banner, read-only state

## Phase 10. Final pass

- [ ] Every role against every screen and action
- [ ] Keyboard and screen-reader pass; both colour modes
- [ ] Long names, long lists and empty clinics
- [ ] Check with a pilot clinic that the access table is right

---

## Decisions needed

| # | Question | We assume | Needed by |
| --- | --- | --- | --- |
| 1 | Can a nurse approve an intake? Page 1 says nurses prepare it; pages 6 and 7 say a vet or nurse approves. | Yes for intake, never for owner summaries | Phase 5 |
| 2 | Can one person be both clinic admin and vet? | Yes, but the screens show one role at a time | Phase 2 |
| 3 | Are the cells marked * in the access table right? | Yes, until the pilot clinic says otherwise | Phase 2 |
| 4 | How does someone sign in after losing the phone with their authenticator app? The spec does not say. | Nothing yet: the code screen offers no help | Before real use |
| 5 | What are the refund choices after the free cancellation time? The spec asks for a refund rule but lists none. | Keep the deposit, refund nothing or refund everything | Phase 6 |
| 6 | How does a clinic remove someone who has left? The spec does not say. | Nothing yet: a clinic admin can change a role but not remove a person | Before real use |
| 7 | Can one person hold licenses in several regions? Page 3 has room for one number and one expiry date. | Yes, each region has its own number and date | Before the tables are built |

## Left for the backend

Not in this plan. Each screen above needs these before real use.

- **Data and access:** Supabase tables, row-level security per role, sign-in with 2FA (including the `/auth/callback` page the email link opens), an idle lock the server enforces too, staff invites, audit log rows for every important write.
- **Rules engine:** `decide(input, rules)` in `packages/core`, seeded with the verified rows on spec page 7, one test per row.
- **Schedule:** slot calculation, double-booking protection, live updates on Today.
- **Integrations:** Stripe Connect, charges and webhooks; Daily rooms and webhooks; Gemini tasks with personal details removed; Resend emails.
- **Scheduled jobs:** AI queue, notifications, expired holds and links, nightly VCPR check.
- **CSV import and consent:** imported patients have owners who gave no consent, while a clinic may only see consented pets. Decide how to hold them before importing real data.

The spec describes these but gives them nowhere to be stored:

- Staff invites, and a queue for AI jobs.
- `clinic_members`: a license number and expiry date for each region (decision 7), and a photo.
- `clinic_locations` and `templates`: a name.
- `clinics`: `plan_status`. Logo, phone, email, ER partner, booking limits, currency, refund rule and "page published" can go in `settings`.
- `visits`: location, which the Today filter uses.
- `follow_ups`: linked visit, close reason, call log.
- `threads`: assigned staff member. Saved replies can be a kind of `templates`.
- `referrals`: receiving clinic, needed for the incoming tab.
- Status lists for reminders, protocols, payments, imports and patient links.
