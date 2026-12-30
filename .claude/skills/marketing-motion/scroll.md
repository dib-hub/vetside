# Scroll patterns

Patterns to adapt, not paste blindly: confirm each API against current docs before use.

## Reveal on entry (CSS only)

The element's own style is its finished state. The keyframe supplies only the start.

```css
@keyframes rise-in {
  from { opacity: 0; transform: translateY(12px); }
}

@media (prefers-reduced-motion: no-preference) {
  @supports (animation-timeline: view()) {
    .reveal {
      animation-name: rise-in;
      animation-timing-function: linear;
      animation-fill-mode: both;
      animation-timeline: view();
      animation-range: entry 0% entry 60%;
    }
  }
}
```

Do not use the `animation` shorthand here: the build folds the timeline into it, browsers reject the result, and the effect silently stops working in production only.

Browsers without scroll-driven animation show the content with no animation. That is the fallback; do not add a scroll listener to imitate it.

Image wipe: same structure, animating `clip-path` from `inset(0 0 100% 0)`. Parallax: animate `translateY` between `-24px` and `24px` over `animation-range: cover`.

## Page progress (CSS only)

```css
.page-progress {
  position: fixed;
  inset: 0 0 auto 0;
  height: 2px;
  transform-origin: 0 50%;
  transform: scaleX(0);
}

@keyframes grow-x { to { transform: scaleX(1); } }

@media (prefers-reduced-motion: no-preference) {
  @supports (animation-timeline: scroll()) {
    .page-progress {
      animation-name: grow-x;
      animation-timing-function: linear;
      animation-fill-mode: both;
      animation-timeline: scroll(root);
    }
  }
}
```

The bar is decorative: `aria-hidden="true"`, colour from a token. Without support it simply stays empty.

## Chapter markers

Real navigation first, enhancement second.

```html
<nav aria-label="On this page">
  <a href="#how-it-works" aria-current="true">How it works</a>
  <a href="#for-clinics">For clinics</a>
  <a href="#pricing">Pricing</a>
</nav>
```

Mark the current chapter with an `IntersectionObserver` that moves `aria-current`. Style the current link through `[aria-current]`, not a separate class.

## Pinned scroll story

Pin with CSS, not a library: a tall section with a `position: sticky` child one screen high. The steps are ordinary stacked sections in the HTML; the sticky layout applies only on wide screens with motion allowed.

- Read the scroll position once per frame, for the whole page, and write the result to a custom property the CSS uses. `src/scripts/story.ts` does this with `--words` and `data-at`. Do not add a second listener.
- Measure positions on resize, not on every frame.
- Scrubbed values are linear or eased by distance, never by time, so they do not lag the finger.

## Headline reveal

Words are wrapped in spans at build time and staggered with `animation-delay`: rise 12px and fade, 600 ms, 30 to 50 ms apart, once. No script, so nothing flashes.

## Smooth scrolling (Lenis)

Lenis starts with the stage and nowhere else, and is stepped from the stage's own frame loop (`autoRaf: false`). Do not use its `anchors` option: it lets the browser jump first. `travel.ts` handles clicks on `#` links: a near section scrolls, a far one changes over with a soft wipe in the direction of travel (`document.startViewTransition`), because racing past five acts looks broken. With reduced motion it jumps. It then moves focus to the section. Never on touch devices: native scrolling is better there.
