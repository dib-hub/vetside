---
paths:
  - "apps/marketing/**"
---

# Marketing site rules (apps/marketing)

This is Astro 7. Check https://docs.astro.build before using an API from memory.

## Static only

- No adapter, no server rendering, no database, no auth, no secrets. If a page needs data, it belongs in `apps/app`; the marketing domain forwards `/c/*` there.
- Ship no JavaScript by default. A script or an island needs a reason a user would notice.
- React is not installed. Add it only for the 3D hero, as one island that hydrates when visible.

## This site is the showpiece

The marketing site carries the brand: 3D, scroll animation and scroll progress are expected here and forbidden in the product app. Use the `marketing-motion` skill before writing any of it.

## Budgets (a change that breaks one does not merge)

- LCP under 2.5 s on a mid-range phone; the LCP element is an image or text, never a canvas.
- Hero media 2.5 MB or less. GLB 1.5 MB or less.
- 60 fps target while scrolling. Animate `transform` and `opacity` only.
- With `prefers-reduced-motion`, nothing pins, scrubs, parallaxes or rotates.

## Content

- No invented numbers, testimonials, logos or case studies. Missing facts become a visible placeholder in square brackets.
- Real photographs of real pets and vets, or a plain placeholder block. No AI-generated images.
- Each page sets its own title, description and Open Graph image. The site has a sitemap and `robots.txt`.
- No third-party trackers. If analytics are added, EU and UK visitors get a banner with Reject all.
