import { Color } from "three";

export const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const ramp = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** How much of the letter lies open on the desk while the change into its act runs. The stage and the page both read it. */
export const unrolled = (leg: number) => ramp(0.14, 0.94, leg);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
/** Shaders write display values straight to the canvas, so colours stay in sRGB. */
export const raw = (name: string) => new Color(token(name)).convertLinearToSRGB();

/** A box on screen, in pixels from the top left. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
