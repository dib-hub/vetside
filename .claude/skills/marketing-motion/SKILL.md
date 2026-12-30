---
name: marketing-motion
description: How to build animation, scroll effects, scroll progress and 3D on the marketing site (apps/marketing). Use before adding or changing any motion, footage, Lenis or three.js code, a pinned or scrubbed section, a hero, or a page transition there. Not for apps/app, which stays calm.
---

# Marketing motion

The marketing site is the showpiece: it should feel crafted, and it must still load fast and read well with motion off. Motion here explains the product; it never decorates. Use the `design-system` skill for colour, type and layout.

Check each library against its current docs before use: versions move faster than this file.

## Pick the lightest tool that does the job

| Need | Tool | Notes |
| --- | --- | --- |
| Reveal on entering the viewport, small parallax, image wipe | CSS scroll-driven animation (`animation-timeline: view()`) | No JavaScript. See [scroll.md](scroll.md) |
| Page scroll progress bar, chapter progress | CSS `animation-timeline: scroll()` | No JavaScript |
| Headline word reveal | CSS: words wrapped in spans at build time, staggered with `animation-delay` | Once, on load. No JavaScript, so nothing flashes.  |
| Pinned section with scrubbed steps | CSS `position: sticky` inside a tall section, plus one scroll reading per frame | Only on a page without the stage |
| The stage behind the home page | three.js (vanilla), fed by one scroll reading per frame | One lazy module, no React. See [3d.md](3d.md) |
| Smooth wheel scrolling | Lenis | Pointer devices only; off for touch and reduced motion |
| Page-to-page transition | The browser View Transitions API through Astro | Check Astro's current docs for the component name |

Installed in `apps/marketing`: `three` and `lenis`. They load only on devices that get the stage. Do not add an animation library until CSS and these two cannot do the job.

## Floor (binding)

1. **Finished by default.** Every element's resting style is its final, readable state. Animation starts from an offset in a keyframe `from`; nothing depends on JavaScript or animation support to become visible.
2. **Reduced motion.** Under `prefers-reduced-motion: reduce` nothing pins, scrubs, parallaxes or rotates, Lenis does not start, and the stage is replaced by its photographs, stacked. Wrap motion in `prefers-reduced-motion: no-preference`; do not bolt reduction on afterwards.
3. **Prose never moves under the reader.** Body text may fade or rise once as it enters; it is never moved while it is being read. On the stage each act's words hold still and only fade as the scene changes.
4. **Transform and opacity only.** Never animate layout properties, never `transition: all`. Scrubbed motion uses linear easing so it tracks the finger.
5. **One scroll idea per section, one 3D stage per site.** On the home page that is the night. Another page may have one pinned story instead.
6. **The LCP is not the canvas.** The headline and photograph paint first; the stage loads after them and only on capable devices.
7. **Budgets.** LCP under 2.5 s on a mid-range phone; each clip 2 MB or less (3.5 MB for the one the scroll plays), loaded as the reader gets near it; device pixel ratio capped at 1.5 for the stage; 60 fps on integrated graphics; drawing stops when the tab is hidden or the stage is covered.
8. **Keyboard and screen readers get the whole story.** Pinned steps are real content in document order. Decorative canvases and progress bars are `aria-hidden`. Chapter navigation is real links.

## Reflex

- Entrances: rise 12px and fade, 600 ms, once. Stagger siblings by 30 to 50 ms. Parallax moves 24px at most.
- A pinned section's scroll track is about 200 to 300% of the viewport height: long enough to read each step, short enough not to trap the reader.
- On screens under 768px, replace the pinned story with stacked sections and plain reveals.
- Animate one or two things per viewport. If everything moves, nothing reads.
- No autoplaying carousel, ticker or count-up.

## Scroll progress

The site shows the reader where they are. Three patterns, lightest first; details in [scroll.md](scroll.md):

- **Page progress**: a thin bar or line bound to the root scroll. Pure CSS, decorative, `aria-hidden`.
- **Chapter markers**: a short list of links to the page's sections, with the current one marked `aria-current`. This one is navigation, so it is real markup and works without JavaScript.
- **Story steps**: inside the pinned section, a step indicator (1 of 3) that the same scroll reading updates.

### How progress looks here

- The home page has a clock along the bottom edge: the time of night, and a row of steps: one per act, from dark to light, filling as the reader goes. The stops are real links and the current one has `aria-current`.
- Below 1024px the clock is hidden, the page is an ordinary scroll, and a 2px line under the header fills instead. With motion reduced on a wide screen the clock stays and steps from act to act.
- The header keeps "Book a video demo" in place at all times. In the menu one lit key slides to the current section.
- Anything that moves by itself for more than five seconds has a visible pause control: the pause button beside the clock.

## The look: a house at night, a clinic by day

By night the page is deep evergreen; in the morning it turns white. Colours and type come from `packages/ui/tokens.css`.

- Evergreen and white everywhere; apricot in small amounts for what is on. Photographs and lamplight bring the rest of the warmth. No cream.
- Light means something. It comes on when the clock strikes, when the vet signs, and when morning comes. Never a glow: no coloured shadows, halos or blurred light behind type, buttons or panels. A light that strikes pulses twice at most.
- Buttons are keys with a strip at the end (`components/button.astro`). Pointed at, the strip's colour fills the key.
- One typeface, Mona Sans: wide for headlines, narrow for data. Corners are 0.25 to 0.5rem. No pills.

## The home page story

One night, one dog, one unbroken shot. The page opens at 9:12 PM and scrolling moves the clock to morning. Every act has its own layout and its own scroll move; never use the same one twice.

| Act | Time | The scroll does | The product shows |
| --- | --- | --- | --- |
| Home | 9:12 PM | Moves in on Luna, lying in front of a lit clock | The promise and the demo button |
| Town | 9:14 PM | Flies over the lit town | What owners ask at night |
| Check | 9:16 PM | Moves an exam lamp over her; then all goes red | The fixed questions, and what one yes does |
| Visit | 9:40 PM | Shrinks her into the call window | The video visit |
| Rules | 9:58 PM | Lifts one state after another out of the map | What each state allows |
| Approval | 10:21 PM | Strikes a line, writes the correction, stamps it, and the light behind the letter comes on | The AI draft, then the vet's signature |
| Record | to 7:30 AM | Lights a wall of viewer panels one by one, with a real chest X-ray, while pages land in a row | One timeline |
| Clinic | Morning | Ordinary scroll, on the lit viewer | Console, existing systems, promises, plans as a nine-panel viewer, questions |
| Demo | 7:30 AM | Brings up the light on the opening scene: Luna lies on the ledge that holds the words | Book a video demo |

- The stamp follows the design system's rule: it presses in only where a person approves something, never as decoration.
- Words sit where the subject is not.
- No italic or coloured word inside a headline, no small label above it, no row of identical cards: the user rejected these as generic.

## Before you finish

1. Turn on reduced motion in the OS and reload: everything is readable and still.
2. Disable JavaScript: every section's content is present and visible.
3. Throttle to a mid-range phone in dev tools: check LCP and that scrolling stays smooth.
4. Tab through the page: order makes sense, nothing focusable is hidden behind a pinned layer.
5. Check the weight of what you added against the budgets.
6. Say which of these you ran and which you did not.
