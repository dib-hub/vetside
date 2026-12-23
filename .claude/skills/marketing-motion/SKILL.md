---
name: marketing-motion
description: How to build animation, scroll effects, scroll progress and 3D on the marketing site (apps/marketing). Use before adding or changing any motion, GSAP, Lenis, three.js or React Three Fiber code, a pinned or scrubbed section, a hero, or a page transition there. Not for apps/app, which stays calm.
---

# Marketing motion

The marketing site is the showpiece: it should feel crafted, and it must still load fast and read well with motion off. Motion here explains the product; it never decorates. Use the `design-system` skill for colour, type and layout.

The libraries below are not installed yet. Install each one in `apps/marketing` when its first use lands, and check its current docs: versions move faster than this file.

## Pick the lightest tool that does the job

| Need | Tool | Notes |
| --- | --- | --- |
| Reveal on entering the viewport, small parallax, image wipe | CSS scroll-driven animation (`animation-timeline: view()`) | No JavaScript. See [scroll.md](scroll.md) |
| Page scroll progress bar, chapter progress | CSS `animation-timeline: scroll()` | No JavaScript |
| Headline word reveal | GSAP SplitText | Once, on load or first view |
| Pinned section with scrubbed steps (the scroll story) | GSAP ScrollTrigger | The only place a section pins |
| 3D hero that responds to scroll | React Three Fiber + drei, driven by ScrollTrigger | One island. See [3d.md](3d.md) |
| Smooth wheel scrolling | Lenis | Pointer devices only; off for touch and reduced motion |
| Page-to-page transition | The browser View Transitions API through Astro | Check Astro's current docs for the component name |

Reach for GSAP only where CSS cannot do it: pinning, scrubbing a timeline, splitting text, driving the 3D scene.

## Floor (binding)

1. **Finished by default.** Every element's resting style is its final, readable state. Animation starts from an offset in a keyframe `from`; nothing depends on JavaScript or animation support to become visible.
2. **Reduced motion.** Under `prefers-reduced-motion: reduce` nothing pins, scrubs, parallaxes or rotates, Lenis does not start, and the 3D hero is its static poster. Wrap motion in `prefers-reduced-motion: no-preference`; do not bolt reduction on afterwards.
3. **Prose never moves under the reader.** Body text may fade or rise once as it enters; it is never scrubbed, pinned behind other content, or moved while it is being read.
4. **Transform and opacity only.** Never animate layout properties, never `transition: all`. Scrubbed motion uses linear easing so it tracks the finger.
5. **One scroll idea per section, one pinned section per page.** A page may have reveals throughout, one scroll story, and one hero. Not more.
6. **The hero's LCP is not the canvas.** An AVIF poster or the headline paints first; 3D loads after first paint, only when the hero is on screen, and only on capable devices.
7. **Budgets.** LCP under 2.5 s on a mid-range phone; hero media 2.5 MB or less; GLB 1.5 MB or less; device pixel ratio capped at 1.75; 60 fps target; rendering pauses when the canvas is off screen or the tab is hidden.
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
- **Story steps**: inside the pinned section, a step indicator (1 of 3) that the same ScrollTrigger timeline updates.

### How progress looks here

- Page progress is a hairline down the left edge of the viewport that fills in `primary`, with one short tick per chapter. On screens under 768px it becomes a 2px bar across the top.
- At the foot of the hairline sits a page counter in `font-mono`: `03 / 07`, current chapter over total.
- Chapter markers are the ticks' labels: real links, shown on hover and focus, always present for keyboard and screen-reader users.

## The hero and the stamp

- The 3D object is the health passport. Scrolling opens the cover; its pages show the pet's timeline.
- As each chapter of the page arrives, a stamp presses onto the passport page: it scales from 1.15 to 1 and fades in over 250 ms, once, tilted 8 to 14 degrees. It does not scrub, bounce or repeat.
- Stamps follow the design system's rule: each one marks something a person confirmed (records confirmed, summary approved, visit completed). The chapters are written so that is true.
- Section dividers may use ruled lines that draw across as they enter view; record lists are ruled like a ledger.

## Before you finish

1. Turn on reduced motion in the OS and reload: everything is readable and still.
2. Disable JavaScript: every section's content is present and visible.
3. Throttle to a mid-range phone in dev tools: check LCP and that scrolling stays smooth.
4. Tab through the page: order makes sense, nothing focusable is hidden behind a pinned layer.
5. Check the weight of what you added against the budgets.
6. Say which of these you ran and which you did not.
