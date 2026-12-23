---
paths:
  - "apps/**/*.{tsx,astro,css}"
  - "packages/ui/**"
---

# UI floor

These hold for every page, component and stylesheet. The full system is the `design-system` skill: use it before UI work.

- Colours, fonts and radii come from `packages/ui/tokens.css` through role utilities (`bg-background`, `text-muted-foreground`, `border-input`). No hex values, no arbitrary colours (`bg-[#...]`), no stock Tailwind palette (`bg-green-700`, `text-gray-500`) in a component.
- A missing colour is a new role in `tokens.css`, never a literal.
- Text contrast is 4.5:1 or more; controls and focus rings 3:1 or more.
- Every interactive element is a real `<button>`, `<a href>` or form control, reachable by keyboard, with a visible focus ring.
- Danger is never colour alone: it carries an icon and a label.
- Every screen has loading (skeletons), empty, error and 375px states.
- No emoji in the interface. Icons are Lucide at 1.5px stroke.
- A stamp marks only what a person confirmed or approved. Never on AI-drafted, pending or failed content, never as decoration.
- No motion in `apps/app` beyond 150 to 250 ms CSS transitions.
