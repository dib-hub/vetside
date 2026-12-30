---
name: design-system
description: The house design system for this repo. Use before writing, changing or reviewing any UI - pages, components, styles, charts, copy placement, icons or dark mode - in apps/app or apps/marketing. For animation, scroll effects or 3D on the marketing site, also use marketing-motion.
---

# Design system

The look is locked. `packages/ui/tokens.css` is the single source of truth for colour and type, and it overrides anything below, anything in a third-party skill, and your own taste. Do not propose a new palette, font pairing or visual style; apply this one. Never copy a value out of `tokens.css` into a component or into this file.

## The brand: evergreen

A calm clinic by day, a house with a lamp on by night. Deep evergreen and clean white do the work, and a little apricot marks what matters. Both apps use it. The marketing site tells it as a story from 9:12 PM to 7:30 AM; the product is the same clinic in daylight, quiet and exact.

Three ideas carry it. When a new screen needs a decision, decide from these:

1. **Green and white are the building; apricot is the lamp.** Surfaces, type and controls are evergreen and white. No cream, no oat. The rest of the warmth comes from photographs of animals and people.
2. **Apricot means on.** `highlight` marks what is switched on over a dark surface: the current menu item, the strip on a key, an approved letter. It is a flat colour. Nothing glows: no coloured shadows, no halos, no blurred light behind type or buttons.
3. **A person decides.** The strongest emphasis on a screen belongs to a human approval, because that is the product's first rule (AI prepares, a human approves).

### Colour

Values live in `tokens.css` only. By role:

| Role | What it is | Use |
| --- | --- | --- |
| `background`, `muted` | White with a breath of green; a panel beside it | Page, trays, table heads |
| `card` | Pure white | Anything that holds content |
| `primary` | Evergreen | The one main key on a screen, the current tab, links |
| `inverse` | Deep evergreen, the night colour | Sidebars, the video room, night scenes |
| `highlight` | Apricot | What is on, over `inverse` or `primary`. On a light surface it needs a dark edge or it disappears |
| `secondary`, `accent` | Pale green | Good states, hover, quiet selection |
| `warning`, `destructive` | Outside the brand on purpose | Only for what needs attention or is dangerous |

### Shape

- Precise, not soft: corners are 3 to 8px (`rounded-sm` to `rounded-3xl` already resolve to that). Only faces, status dots, notification counts and the stamp are round. No pills.
- Depth comes from surfaces and hairlines, not from shadows. Panels sit side by side with a 1px gap.

### Keys

- A button is a key. The primary one is evergreen with an apricot strip at its end (`key-lamp`), which brightens when the key can be pressed. One lit key per screen: a second action is `outline`, a third is `ghost`.
- Switches between views (menus, tabs in a tray, plan switches) are keys in a tray: the current one is pressed, in `primary` on light surfaces and in `highlight` on dark ones.
- On the marketing site the strip's colour fills the whole key when it is pointed at. In the product it only brightens.

### The mark

- `packages/ui/brand/mark.svg`: a crescent, cut square at the top and tapering to a point. A moon, for care after hours, and a pet curled up. It draws in `currentColor`: `text-primary` on light surfaces, `text-inverse-foreground` or `text-highlight` on `bg-inverse`.
- `packages/ui/brand/mark-lit.svg`: the crescent in white on an evergreen tile, for favicons, app icons and any size under 24px. It is an asset file, so it carries its own colour values.
- `packages/ui/brand/stamp.svg`: the small round stamp with a tick, for confirmed items only (see below). It is not the logo.
- The wordmark is live text: "PetVet" in `font-display`, weight 640, beside the mark with a gap of about a third of the type size, the mark centred on the capitals. Never redraw, stretch, outline or recolour either one. Minimum mark size 20px; clear space of half its width on every side.

### Photography

- Real animals and people, sharp enough to see single hairs, at home in the evening or on white by day. The animal keeps its natural colour; everything round it is graded to deep evergreen, with warm lamplight.
- Luna is one dog, a black and white border collie. Use the same dog everywhere she is named.
- No soft, noisy or enlarged footage. Start from 4K for anything that fills a screen.

### The stamp

A stamp means a person confirmed or approved this. Use it only for that:

- an owner-confirmed record item, a vet-approved intake or summary, a completed visit, a verified rule with its source.
- Never on AI-drafted, unconfirmed, pending or failed content, and never as decoration. A stamp on something no human checked is a lie in the interface.

How it is built:

- A ring (1.5px), a dashed inner ring (1px), and in the centre a tick, a date or initials. Ring text is semibold, sentence case, 12px or larger, naming what happened and who or when: `Approved · Dr. Patel · Dec 21`.
- Colour: `text-primary` on light surfaces; `text-highlight` on `bg-inverse`.
- In the product it sits straight, at most one per card or row, and never replaces the text status beside it. On the marketing site it may tilt 8 to 14 degrees anticlockwise, one per section.
- Lists of records and timeline entries are ruled like a ledger: hairline `border-border` rules between rows, a `font-mono` date or id in the first column.

The rules come in three tiers.

- **Floor**: binding. A change that breaks one is not done.
- **Reflex**: the default. You may depart from one only with a reason written in the pull request.
- **Finish**: what separates good from adequate. Not blocking.

## Floor

### Tokens

- Components use role utilities only: `bg-background`, `bg-card`, `bg-muted`, `bg-primary`, `bg-secondary`, `bg-inverse`, `bg-highlight`, `bg-destructive`, `bg-warning`, and each one's `-foreground` partner for text on it; `border-border` for dividers, `border-input` for controls, `ring-ring` for focus.
- No hex, `rgb()`, `hsl()` or `oklch()` literal, no arbitrary colour (`bg-[#...]`), no stock Tailwind palette (`bg-green-700`) and no hard-coded shadow or border colour in a component. Zero and structural values (`transparent`, `currentColor`) are exempt.
- Choose a role by what the element is, not by the hue it has today. A missing role is added to layer 2 of `tokens.css`; a missing brand colour is added to layer 1.
- Always pair a surface with its own foreground: `bg-primary text-primary-foreground`, never `bg-primary text-white`.
- `highlight` is for small emphasis with `highlight-foreground` text. It is never a large surface, or more than about 5% of a viewport. Over `inverse` it may be the one lit key; on a light surface it is never a button.

### Contrast and colour meaning

- Text and placeholders: 4.5:1 or more. Large text (24px and up), control borders and focus rings: 3:1 or more. Measure on the surface the element finally sits on, in every state (hover, selected, focused, disabled-but-readable).
- Danger always has an icon and a label. Status is never colour alone; pairs that must be told apart differ in lightness, not only hue.
- Status colours (visit, follow-up, VCPR, record) are fixed app-wide. Define each mapping once and import it.

### Type

- One family, Mona Sans, set at three widths. `font-display` (wide, 560, tight) for display text and headings; `font-sans` (normal, 400, 500, 600) for interface and text; `font-mono` (narrow, tabular figures) only for record labels (dates, ids) and counters. The classes set width, weight and spacing; do not set them by hand. No other family.
- Sizes in px: 64 and 48 display; 36 and 28 headings; 20, 18, 16 body (line height 24); 14; 12. Nothing in between, nothing under 12.
- Doses, weights, money and times use `tabular-nums`.
- Prose lines are 45 to 75 characters wide.

### States and structure

- Every screen ships loading (skeletons, never spinners), empty (one sentence and one action), error (what happened and a retry) and a 375px layout. Every control has hover, active, focus-visible and disabled states.
- One primary action per screen. Destructive actions confirm in a dialog.
- Interactive elements are real `<button>`, `<a href>` and form controls. Touch targets are 44px or more. Inputs have visible labels; errors sit by their field and say how to fix the problem.
- Keyboard focus is always visible and wins over hover styling.
- Every visible string is an i18n key.

### Honesty

- No invented metric, testimonial, logo wall or case-study count. A missing fact is a visible `[PLACEHOLDER]`.
- No AI-generated images. Real photographs of real pets and vets in natural light, or a plain placeholder block.
- If you did not check something (contrast, keyboard path, the 375px layout), say so. A claimed pass that was not run is the worst failure on this list.

## Reflex

- Owner app is designed at 375px first. Clinic console is designed at 1280px and fully usable at 768px.
- Spacing steps: 4, 8, 12, 16, 24, 32, 48, 64, 96. Section gaps on marketing pages are 96px or more and vary; they are not all the same.
- Icons are Lucide at 1.5px stroke, sized to the text beside them.
- Optimistic UI for non-money actions only. Money waits for the webhook.
- Video visit times show the time zone, and both zones when the clinic's and owner's differ.
- Sentence case everywhere. No all-caps except short labels of three words or fewer.
- In `apps/app`, motion is a CSS transition of 150 to 250 ms, ease-out, on `transform` or `opacity`. Cards lift 2px on hover. Never `transition: all`; never animate `width`, `height`, `top` or `left`; no bounce.

### Copy

- Plain words a pet owner uses. Never a diagnosis or home-treatment advice.
- Banned: elevate, seamless, unleash, next-gen, delve, revolutionary, game-changing, "we've got you covered". No exclamation marks outside genuine emergencies.
- A hero has at most four text elements: one headline of two lines or fewer, one supporting line of 20 words or fewer, one primary action, one secondary.

### Charts and KPI tiles (clinic console and reports)

- A dashboard row has four or five KPI tiles, then one main visual, then two or three supporting ones. Each number comes from its SQL view, so tiles, reports and CSV match.
- Bars and lines for comparison and change over time. No pie or donut for more than five categories; prefer a sorted bar.
- Marks are 3:1 or more against the surface; labels 4.5:1 or more. Series are told apart by lightness and a direct label, not hue alone.
- Every chart has a title that states what it shows, labelled axes with units, and an empty state.

### Dark mode

- Dark is opt-in: `class="dark"` on `<html>`. It is defined in the `.dark` block of `tokens.css`, which overrides only the brand values that move. The marketing site stays light.
- Components need no `dark:` colour utilities: roles already resolve to the right value. Use `dark:` only for things that are not colour roles, such as swapping an image.
- Dark is designed, not inverted: the ground is deep evergreen (never pure black), text is never pure white, and the keys are what is lit. Keep it that way when retuning, and contrast-check every pair again.
- Test both modes before calling a screen done.

## Finish

- One idea per screen is visibly the most important; squint and it should still be obvious.
- Align to a shared left edge; avoid centring long text.
- Avoid the generated-site template: centred hero, three identical icon cards, call to action, footer. Vary section layouts, and never run more than two left-right split sections in a row.
- No gradient washes, glassmorphism, purple-blue glows, emoji, cartoon mascots, paw or bone patterns, stickers, or cut-out pets on pastel blobs.
- Photography carries the warmth; the interface stays quiet.

## Before you finish

1. Search the diff for `#`, `rgb(`, `-[#` and stock palette classes: none in components.
2. Each new screen has loading, empty, error and 375px states.
3. One primary action; destructive actions confirm.
4. Keyboard path works end to end and focus is visible.
5. Strings are i18n keys; no banned words; no invented facts.
6. State which of these you checked and which you did not.

For an independent second look, hand the diff to the `ui-reviewer` agent.
