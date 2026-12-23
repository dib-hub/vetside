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
      animation: rise-in linear both;
      animation-timeline: view();
      animation-range: entry 0% entry 60%;
    }
  }
}
```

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
      animation: grow-x linear both;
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

## Pinned scroll story (GSAP ScrollTrigger)

The three steps are ordinary stacked sections in the HTML. JavaScript upgrades them into a pinned sequence only on wide screens with motion allowed; `gsap.matchMedia` undoes everything when the conditions stop matching.

```js
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const mm = gsap.matchMedia();
mm.add("(prefers-reduced-motion: no-preference) and (min-width: 768px)", () => {
  const steps = gsap.utils.toArray("#story [data-step]");
  const timeline = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: "#story",
      start: "top top",
      end: "+=250%",
      pin: true,
      scrub: true,
    },
  });
  steps.forEach((step, i) => {
    if (i > 0) timeline.fromTo(step, { autoAlpha: 0 }, { autoAlpha: 1 }, i);
    if (i < steps.length - 1) timeline.to(step, { autoAlpha: 0 }, i + 0.8);
  });
});
```

- `ease: "none"` on scrubbed tweens; easing a scrubbed timeline makes it lag the finger.
- Update the "1 of 3" indicator from the same timeline (`onUpdate` reading `timeline.progress()`), not from a second listener.
- Load this script only on pages that have a story.

## Headline reveal (GSAP SplitText)

Split into words, rise 12px and fade, 600 ms, staggered 30 to 50 ms, once. Keep the full sentence available to screen readers (SplitText can add an `aria-label`; verify in its docs). Run it after fonts load so words do not re-wrap mid-animation.

## Smooth scrolling (Lenis)

Start Lenis only when `matchMedia("(pointer: fine)")` matches and reduced motion is off, and connect it to ScrollTrigger's update as Lenis's docs describe. Never on touch devices: native scrolling is better there.
