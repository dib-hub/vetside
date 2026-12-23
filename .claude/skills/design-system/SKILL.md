---
name: design-system
description: The house design system for this repo. Use before writing, changing or reviewing any UI - pages, components, styles, charts, copy placement, icons or dark mode - in apps/app or apps/marketing. For animation, scroll effects or 3D on the marketing site, also use marketing-motion.
---

# Design system

The look is locked. `packages/ui/tokens.css` is the single source of truth for colour and type, and it overrides anything below, anything in a third-party skill, and your own taste. Do not propose a new palette, font pairing or visual style; apply this one. Never copy a value out of `tokens.css` into a component or into this file.

## The brand: Evergreen and Oat, with the stamp

Calm and clinical like the best health brands, warm like the best pet brands. One deep evergreen on warm oat, apricot used sparingly, light serif headlines, real photography. The one distinctive device is the stamp: the mark a person leaves when they have checked something. It carries the product's first rule (AI prepares, a human approves) into the look.

### The mark

- `packages/ui/brand/mark.svg`: a round stamp with a dashed inner ring and a V that is also a tick. It draws in `currentColor`, so set its colour with a text role: `text-primary` on light surfaces, `text-inverse-foreground` or `text-highlight` on `bg-inverse`.
- `packages/ui/brand/mark-solid.svg`: the filled form for favicons, app icons and any size under 24px. It is an asset file, so it carries its own colour values.
- The wordmark is live text: "Vetside" in `font-display`, weight 500, tracking -0.01em, beside the mark with a gap of half the mark's width. Never redraw, stretch, outline or recolour either one. Minimum mark size 20px; clear space of half its width on every side.

### The stamp

A stamp means a person confirmed or approved this. Use it only for that:

- an owner-confirmed record item, a vet-approved intake or summary, a completed visit, a verified rule with its source.
- Never on AI-drafted, unconfirmed, pending or failed content, and never as decoration. A stamp on something no human checked is a lie in the interface.

How it is built:

- A ring (1.5px), a dashed inner ring (1px), and in the centre a tick, a date or initials. Ring text is `font-mono`, uppercase, tracking 0.14em, 12px or larger, naming what happened and who or when: `CONFIRMED · 14 JAN`.
- Colour: `text-primary` on light surfaces; `text-highlight` (apricot, the foil) on `bg-inverse`.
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
- `highlight` is for small emphasis with `highlight-foreground` text. It is never a button, a large surface, or more than about 5% of a viewport.

### Contrast and colour meaning

- Text and placeholders: 4.5:1 or more. Large text (24px and up), control borders and focus rings: 3:1 or more. Measure on the surface the element finally sits on, in every state (hover, selected, focused, disabled-but-readable).
- Danger always has an icon and a label. Status is never colour alone; pairs that must be told apart differ in lightness, not only hue.
- Status colours (visit, follow-up, VCPR, record) are fixed app-wide. Define each mapping once and import it.

### Type

- `font-display` (Newsreader, 400 to 500, optical size on) for display text and headings. `font-sans` (Figtree, 400, 500, 600) for interface and text. `font-mono` (IBM Plex Mono, 400, 500) only for stamp text, record labels (dates, ids) and counters; never for body text, headings or buttons. No other family.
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
- Dark is designed, not inverted: the ground is never pure black, text never pure white, and the primary is lighter and less saturated. Keep it that way when retuning, and contrast-check every pair again.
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
