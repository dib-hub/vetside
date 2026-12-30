# Clinic console: frontend plan

Scope: the screens under `/clinic` in `apps/app`. **Frontend only.** Screens read dummy data from JSON files. The database, sign-in service, payments, video, AI and email are not part of this plan; [Left for the backend](#left-for-the-backend) lists them for whoever builds them.

Source: [build-spec.pdf](build-spec.pdf), mainly pages 1 to 3 and 5. Where this plan fills a gap in the spec, it says so.

## Phases at a glance

| Phase | Screens | Status |
| --- | --- | --- |
| 0. Foundation | Components, translations, tests | Done |
| 1. Access | Console layout, role-based screens, sign-in screens | Done, except the clinic switcher |
| 2. Clinic setup | Onboarding, settings, staff | Done |
| 3. Patients | Patient list, patient record, CSV import, rules | Done |
| 4. Schedule | Today, calendar, weekly hours | Done |
| 5. Intake and visits | Intake queue, visit workspace, owner summary | Done |
| 6. Video and payments | Video room, charges, refunds | Done |
| 7. Continuity of care | VCPR tracker, estimates, follow-ups, referrals | Done |
| 8. Outreach | Messages, reminders, notifications | Done |
| 9. Business | Reports, clinic page editor, billing | Done |
| 10. Final pass | Accessibility, dark mode, whole-console review | Done, except the two checks that need people |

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
| Estimates | View* | Act, send* | Draft* | View* |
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
- Only a clinic admin changes roles, credentials and licenses, and nobody changes their own role.*

`lib/auth/roles.ts` turns this table into named capabilities such as `reports.view`. Screens never compare role names. They ask one of two questions:

- `mayOpen(role, "reports.view")`: may this role ever open it? Used for the sidebar and by `<StaffOnly>`, which wraps every page, so a forbidden page never renders its data.
- `can(viewer, "visits.write")`: may this person do it now? Also says no while the console is read only, and to follow-ups, referrals and reports on the Starter plan. Used for every button and form, and for data on shared screens. Screens that only Growth has also wrap their content in `<GrowthOnly>`.

**This is not security yet.** The sign-in is a cookie that anyone can change, and the code is always 123456. Real protection needs the backend, so no real data may be shown before then.

## Folder structure

Follows `.claude/rules/repo.md`. Folders are created when a phase needs them.

```
apps/app/
  app/
    (auth)/                       sign-in, sign-in/code, sign-in/two-step, invite/[token], expired
    clinic/
      layout.tsx                  what changed in this tab, shared by both groups
      (console)/                  sidebar layout; the group adds nothing to the URL
        layout.tsx  error.tsx
        page.tsx                  Today
        [...path]/                "page not found" inside the console
        calendar/  calendar/availability/  intake/  intake/[id]/  patients/  patients/[id]/  vcpr/  visits/[id]/
        estimates/new/  estimates/[id]/  follow-ups/  referrals/  referrals/new/  referrals/[id]/
        reminders/  reminders/new/  reminders/[id]/  messages/  reports/
        settings/                 settings/[section], settings/staff/[id], settings/templates/[id]
      (focus)/                    no sidebar: onboarding/[step], visits/[id]/room
  components/
    ui/                           shadcn, trimmed to the design system
    clinic/                       console only; one folder per area, and setup/ for the forms that settings and onboarding share
    shared/                       used by console and owner app; auth/ holds the sign-in forms
  data/clinic/                    dummy JSON
  lib/
    auth/                         roles.ts, session.ts, idle.ts, schemas.ts
    clinic/                       data.ts, screens.ts; one file of logic per area; setup.ts (sections and steps), setup-schemas.ts (one per form)
    actions/                      auth/, clinic/
  messages/                       en-US.json
  tests/e2e/
```

To add a screen: its `page.tsx`, its line in `lib/clinic/screens.ts` and its capability in `lib/auth/roles.ts`. For a settings section: `lib/clinic/setup.ts` and `components/clinic/setup/setup-section.tsx`. Lists that people change keep the changes with `useTabList`, so every screen shows the same until a refresh.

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
- [x] Shared status badge with one color map, and one layout for empty, error and no-access states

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

Data: `services.json`, `templates.json`, `audit-log.json`; more fields in `clinic.json` and `staff.json`. Open Settings as Dana Whitfield, or `/clinic/onboarding`. The demo clinic has every required step except the emergency partner and the rules, so setup can be finished and published.

- [x] Onboarding checklist with progress: profile, locations and hours, services, staff, payments, ER partner, import, rules, publish
- [x] Settings pages that share the onboarding forms
- [x] Staff list and profile: credentials, licence regions and expiry, species, languages, "Show on clinic page"
- [x] Templates editor
- [x] Audit log with person, item and date filters

## Phase 3. Patients

Data: `patients.json`, `records.json`, `rules.json`, `imports.json`; a sample file for the import in `public/demo/`. Pepper has a full record with items nobody confirmed, Saffron an empty one, Bruno has died. The owner of Whiskers stopped sharing records, so the pet is on no patient screen; the visit booked for January 22 stays, with its payment.

- [x] Patient list: search by pet, owner, phone or microchip
- [x] Patient record: profile, consents, and a timeline labelled by source; unconfirmed items never look like fact
- [x] CSV import screens: column mapping, dry run, error report, history
- [x] Rules page: read only, with sources
- [x] Search window from every console page: Ctrl+K, Cmd+K or the Search button

Settled while building:

- Reading the rules is required before publishing; importing is optional, because a new clinic may have nothing to import.
- Items the owner has not confirmed sit in their own box. They never count as an allergy or a current medicine, but the vet is told that some are waiting.
- Front desk sees the pet, the owner and the consents. The medical record is not sent to their browser at all.
- An import refuses a row with any wrong cell and lists why. It skips a pet the clinic already has and names it. The same microchip is the same pet; so is the same name and owner, unless both have a microchip and they differ.
- The record also shows the pet's VCPR, visits, estimates, follow-ups, referrals and reminders, each only to the roles that may open them.

## Phase 4. Schedule

Data: `visits.json` (two weeks around the demo's "now"), `availability.json`, `time-off.json`. Nala was booked for 8:15 AM today and never came, so a vet can mark the no-show. Dr. Patel is away on Friday, January 22. The summary of Clover's visit on January 13 was never sent, so Today still shows it.

- [x] Today: key numbers, needs-attention links, five-column board, vet and location filters, check-in
- [x] Mark a no-show, from the board or the calendar
- [x] Calendar: day and week per vet, colored by mode and also labelled; a list on phones
- [x] Weekly hours for each vet, block time, and the limits for online booking
- [x] Book, move and cancel; dragging also has a button and keyboard way

Settled while building:

- Free times are the vet's hours minus other visits with their buffers and minus blocked time, in steps of 15 minutes. `lib/clinic/schedule.ts` works them out and has no I/O, so the owner's slot picker can use it too.
- Dragging a visit opens the move form with the new time filled in. Nothing moves, and no owner hears about it, before someone presses "Move visit".
- Cancelling and marking a no-show first say what the owner gets back by the clinic's cancellation rule. No money moves.
- Blocking time never cancels visits. The form says how many are in the way.
- A checked-in visit can still be cancelled, but not moved. A check-in by mistake cannot be undone.
- An older visit stays on Today until its owner has the summary.
- The calendar loads visits from four weeks back. It loads more when someone goes further back.
- Only a vet marks a no-show, as spec page 6 says. A vet blocks only their own time; front desk and clinic admins block anyone's and edit the weekly hours.
- Booking does not check the rules, the vet's licenses or the species they treat. That needs the rules engine.

## Phase 5. Intake and visits

Data: `intakes.json`, `visit-notes.json`, `plans.json`, `rule-decisions.json`, `vcpr-events.json`. All on Thursday, January 14: Moose has an intake to approve, Willow lives in Arizona and may get a prescription by video within limits, Rocket is in a clinic visit that can be completed. Willow's visit on January 19 is with a vet who has no Arizona license. The owners of Juniper, Tank and Hazel did not agree to AI, so staff write those summaries.

- [x] Intake queue and detail: Approve, Edit, Ask owner for more
- [x] Visit workspace in three columns; side columns become tabs at 768px
- [x] Notes editor and plan builder, with the plan blocked when it breaks the rule limits
- [x] Rules decision card with "Choose stricter path" and a required reason
- [x] Owner summary: draft, edit, approve and send, for vets only
- [x] Record exam and complete visit

Settled while building:

- An intake summary says who wrote it: AI, AI with changes by the team, or the team alone. Without the owner's consent to AI there is no draft, and staff write it.
- The workspace shows an intake only after someone approved it, except its allergies, which show above the plan at once. An approved intake can still be edited, and then needs a new approval; saving it without a change does not.
- Notes are kept as you type. The plan has its own save button, because it is checked against the limits. A visit cannot be completed while the plan is unsaved or past the limits.
- The rules decision and its limits apply to video visits only. A stricter path needs a reason and cannot be undone.
- A decision holds for one vet on one day. When a video visit moves to another vet or day, when another vet opens it to do the work, or when it has no decision, the strictest path applies until the rules are checked again. So another vet cannot send a summary with medicines for a colleague's video visit. The demo cannot check them again.
- A medicine group that no checked rule covers counts as "only after an exam in person".
- Completing a video visit records a video exam, unless the path was triage, advice or "exam in the clinic". An exam in person is recorded with its own button, also after the visit is complete. It counts from the day of the visit.
- The owner summary takes its medicines and the next check from the plan, so they cannot differ. It can be written once the visit has started. After it is sent, notes, plan and summary are read only. A warning sign that is added to the plan after the draft is listed beside the draft.
- Allergies and weight are repeated above the plan, including allergies the owner has not confirmed, labeled as such. The patient's column can be in another tab or scrolled away while someone prescribes.
- "Generate owner summary" copies the notes and the plan. No AI runs, and no owner gets a message.
- The decisions are rows in the dummy data. A test checks each one against the rule rows, the vet's licenses and the pet's VCPR.

## Phase 6. Video and payments

Data: `payments.json`. Gus's visit on January 16 was paid with two cards. Open Willow's visit as Dr. Patel and press "Start video", or any of today's visits as Sam at the front desk.

- [x] Vet video room layout: a placeholder where the video goes, intake panel, quick notes
- [x] Payment panel on the visit, and refund dialog for front desk and clinic admin
- [x] Payment status always reads as "waiting for confirmation" until it is confirmed

Settled while building:

- The room has no camera or sound. It says so, and the notes typed there are the notes of the visit.
- The owner has one open payment link at a time, so nobody pays twice.
- A refund that is still waiting already lowers what can be refunded. A refund always needs a reason, and a second dialog repeats the amount and the owner before it starts.
- Cancelling a visit starts the refund of the clinic's own rule. Staff can refund the rest by hand.
- A refund is one row for each payment it gives back from, the newest payment first, because Stripe refunds each payment on its own.
- A visit keeps the price and deposit it was booked with, also when the clinic changes the service.
- Nobody owes money for a visit that was cancelled, expired or a no-show, so its open payment link is closed.

## Phase 7. Continuity of care

Data: `vcpr-events.json` (from Phase 5), `estimates.json`, `follow-ups.json`, `referrals.json`, `referral-clinics.json`

- [x] VCPR tracker: table, filters, bulk "Send exam reminder"
- [x] Estimate builder
- [x] Follow-up board: send template, log call, link visit, close with a reason
- [x] Referrals: outgoing and incoming tabs, create form, overdue highlight

Settled while building:

- A region without a checked rule on how long a VCPR lasts counts as expired.
- Exam reminders skip pets that have died and pets that already got one, and the screen names them.
- A nurse drafts an estimate, a vet sends it. A sent estimate can no longer be changed. The owner has 30 days to answer. A declined one creates a follow-up.
- A follow-up closes as won when its linked visit is paid; that is a job for the backend. Staff can only close one as lost, with a reason.
- Only records that are confirmed can go along with a referral. Allergies and current medicines are ticked at the start. The link lasts 30 days.
- The clinic that receives a referral says how far it is; the clinic that sent it closes it. For our own referrals we can write down what the other clinic told us.
- A referral counts as overdue after 7 days without an update. A clinic admin can change that number.

## Phase 8. Outreach

Data: `threads.json`, `reminder-protocols.json`, `reminders.json`, `notifications.json`; saved replies and the automatic reply in `templates.json`

- [x] Message inbox: assign to staff, saved replies, photos
- [x] Reminder protocol builder, 30-day preview, vet approval, queue with Skip
- [x] Notification bell and settings

Settled while building:

- The team shares one inbox: what one person has read counts as read for everyone.
- Reminders go out at 9 AM in the owner's time zone. The queue is worked out from the active protocols; only what was sent or skipped is stored.
- Saving a change to a protocol removes its approval. Whoever may draft one may also pause it and skip a reminder. Only a vet starts a paused one again.
- "Every N days" counts from the first approval, and starts over only when the number of days changes.
- A protocol sends the text of a template. Changing that template in settings does not take the approval away yet; the backend must do that.
- Outside opening hours an owner who writes gets the clinic's automatic reply, which staff wrote.

## Phase 9. Business

Data: `reports.json`, `subscription.json`, `clinic-page.json`. "Show the console as" on the billing page switches between a trial, Growth, Starter and two late payments.

- [x] Reports with date range and CSV export
- [x] Clinic page editor: text, photos, FAQ, publish
- [x] Plan and billing, upgrade card on Starter, past-due banner, read-only state

Settled while building:

- Today and the reports work out their numbers from the same rows, so they match. Today shows care won back for this month and the rest for 30 days.
- The console is read only from the 14th day after a failed payment, and from the end of the period after a plan was canceled. The plan cannot change while a payment is late.
- A read-only console still shows everything and still takes the payment for the plan.
- Moving to Starter closes the clinic page for owners too, and leaves the publish step out of the setup.
- The CSV file writes a quote mark before a value that a spreadsheet would run as a formula.

## Phase 10. Final pass

- [x] Every role against every screen, and the main actions in the access table
- [x] Keyboard, focus and automatic accessibility checks; both color modes
- [x] Long names, long lists and empty clinics
- [ ] A pass with a real screen reader and on a real phone
- [ ] Check with a pilot clinic that the access table is right

How it was checked:

- Browser tests open every screen as every role, and use the keyboard for the main flows. Axe checks each screen at 1280 and 375 pixels, the new ones in dark mode too.
- For long names and long lists, a copy of the app ran with 40-letter names, 400 more patients and 150 more conversations. For the empty clinic, it ran with everything removed that a new clinic does not have yet.
- Lists are sent whole and filtered in the browser. That works with 400 patients; past about 1,000 the backend has to send them in pages.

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
| 8 | Arizona: page 7 says 14 days' supply and 1 refill. The law we link to (A.R.S. § 32-2240.03, read December 24, 2026) now allows 30 days and one 30-day renewal for most medicines. | 14 days and 1 refill, as the spec says | Before the rules engine |
| 9 | Antimicrobials: California and Arizona both stop at 14 days after a video exam, without a refill. No rule key can hold that. | Not shown; the rules page says the law can say more | Before the rules engine |
| 10 | Page 7 gives most states one or two rules and treats every missing one as the strictest answer. Read literally, California allows a video VCPR, yet "exam before telemedicine" is missing and so blocks it. Which missing keys may be ignored? | Literally: no video visit in California may prescribe, because no rule row allows it. The demo shows this | Before the rules engine |
| 11 | Do the shortest notice and "how far ahead" also hold for staff? Page 5 puts them on the calendar without saying. | No: they limit owners who book online, and staff can book any free time | Before the owner app |
| 12 | How does an owner pay when staff book the visit? The spec only describes the owner's own booking. | The visit is booked at once, and staff send a payment link from the visit | Before real use |
| 13 | Does the owner lose the deposit when the clinic itself cancels late? The spec has one rule for both. | Yes, by the same rule; staff can refund the rest | Before real use |
| 14 | Arizona: are the three rows we added right? They say a video exam can start a VCPR and allow a prescription, with an Arizona license. We took them from the law in decision 8; no lawyer has checked them. | Yes, as shown | Before the rules engine |
| 15 | Must the owner agree before their records go to another clinic with a referral? | Not asked. The form shares only what staff tick | Before real use |
| 16 | Who may write and send estimates? Page 1 names only the clinical roles. | Vets and nurses write them, only a vet sends them, a clinic admin reads them | Before real use |
| 17 | Is "care won back" the amount the owner paid, or the total of the estimate? | The total of the estimate | Before the reports use real data |
| 18 | Should a reminder still go out when the owner has already booked that visit? | Yes. Staff can skip it by hand | Before reminders are sent |
| 19 | May a nurse restart a paused protocol without a vet? | No: anyone who drafts can pause it, only a vet starts it again | Before reminders are sent |
| 20 | May an exam reminder be repeated, may the team decline an incoming referral, and may a closed follow-up be opened again? | No to all three | With the pilot clinic |
| 21 | How early may owners join a video visit, and do they see the reason for a refund? | 10 minutes before; no | With the pilot clinic |
| 22 | What do the plans cost? What happens when a trial ends without a card? Does a plan change count at once or from the next period, and does it end the trial? | Prices are left open on the screen; a change counts at once and ends the trial | Before billing |
| 23 | May staff send a payment link again while the owner has not used it, or withdraw an estimate they sent by mistake? The spec describes neither. | No to both. A wrong estimate stays open until the owner answers or 30 days pass | With the pilot clinic |

## Left for the backend

Not in this plan. Each screen above needs these before real use.

- **Data and access:** Supabase tables, row-level security per role, sign-in with 2FA (including the `/auth/callback` page the email link opens), an idle lock the server enforces too, staff invites, audit log rows for every important write.
- **Rules engine:** `decide(input, rules)` in `packages/core`, seeded with the verified rows on spec page 7, one test per row.
- **Schedule:** checking again on the server that a time is free, running the rules decision again when a visit moves, double-booking protection, telling owners about a new time, live updates on Today.
- **Money:** the refund by the clinic's rule and closing the open payment link when a visit is cancelled, closing a follow-up as won when its visit is paid, and audit log rows for refunds.
- **Integrations:** Stripe Connect, charges and webhooks; Stripe Billing for the plan; Daily rooms and webhooks; Gemini tasks with personal details removed; Resend emails.
- **New clinics:** each one starts with the standard templates, because staff can change templates but not add one.
- **Scheduled jobs:** AI queue, notifications, reminders, expired holds, estimates and links, nightly VCPR check, read-only after 14 days.
- **Files:** a short-lived link from a record item to the page it was read from.
- **CSV import and consent:** imported patients have owners who gave no consent, while a clinic may only see consented pets. Decide how to hold them before importing real data.

The spec describes these but gives them nowhere to be stored:

- Staff invites, and a queue for AI jobs.
- `clinic_members`: a license number and expiry date for each region (decision 7), and a photo.
- `clinic_locations` and `templates`: a name.
- `clinics`: `plan_status`. Logo, phone, email, ER partner, booking limits, currency, refund rule and "page published" can go in `settings`.
- `visits`: location, which the Today filter uses, and the price, deposit and currency at booking.
- `availability`: `mode` needs a value for hours that take both kinds of visit; we use `any`.
- `record_items`: the last day of a medicine, and when the owner confirmed an item. `rules`: the name of the source.
- `pets`: the date of the weight, because an old weight means a wrong dose.
- `intakes`: when it was approved, and the questions staff asked the owner. `rule_decisions`: which stricter path the vet chose, and when; it only has room for the reason and the person.
- `payments`: whether a row is a charge or a refund, which charge a refund belongs to, the reason, who did it, and the last four digits of the card. `visits`: when a visit was booked and when it was cancelled.
- `estimates`: deposit, when it was sent and answered, and who wrote it.
- `follow_ups`: linked visit, closing date and reason, call log.
- `referrals`: receiving clinic, needed for the incoming tab; the pet and owner of an incoming one; the date of each step; the visit; which records were shared. Also the list of clinics we refer to, and the days until one is overdue.
- `threads`: assigned staff member, and when the team last read it. `messages`: which ones were automatic. Saved and automatic replies can be a kind of `templates`.
- `reminder_protocols`: status, channels, when it was approved, and the day "every N days" counts from. `reminders`: who skipped one, and the booking it led to. Vaccines need a fixed list of names.
- `notifications`: a kind for a payment that failed. Which alerts each person wants, and which exam reminders were sent.
- `subscriptions`: since when a payment is late. `clinics`: the texts, photos and questions of the clinic page.
- Status lists for reminders, protocols, payments, imports and patient links.
