import Lenis from "lenis";
import "lenis/dist/lenis.css";
import type { Paper } from "./stage";

const clamp = (x: number) => Math.min(1, Math.max(0, x));

/**
 * Runs only on a wide screen with a mouse and motion allowed; the page script decides. Everyone else keeps the page as
 * it is written: photographs, text and product screens, stacked.
 */
export async function startFlight(host: HTMLElement, sections: HTMLElement[], papers: Paper[]) {
  const root = document.documentElement;
  const [{ createStage, ramp }] = await Promise.all([import("./stage"), document.fonts.ready]);
  const places = sections.map((section) => {
    const image = section.querySelector("img");
    if (!image) throw new Error(`No photograph in #${section.id}`);
    const [x = 0.5, y = 0.5] = (section.dataset.focus ?? "").split(" ").map(Number);
    return { image, video: section.dataset.video ?? null, once: section.hasAttribute("data-once"), focus: [x, y] as [number, number] };
  });
  const papersAt = sections.findIndex((s) => s.id === "record");
  // If the stage fails, the photographs in each section stay and only the cloud is missing.
  let stage: ReturnType<typeof createStage> | null = null;
  try {
    stage = createStage(host, places, papers, papersAt);
  } catch (error) {
    console.error(error);
  }

  const lenis = new Lenis({ autoRaf: false, anchors: true });

  const ground = document.getElementById("ground");
  let box: { top: number; run: number }[] = [];
  let groundTop = Infinity;
  let groundEnd = 0;
  const measure = () => {
    groundTop = ground?.offsetTop ?? Infinity;
    groundEnd = groundTop + (ground?.offsetHeight ?? 0);
    box = sections.map((s) => ({ top: s.offsetTop, run: Math.max(1, s.offsetHeight - innerHeight) }));
  };
  measure();
  new ResizeObserver(measure).observe(document.body);
  // Tabbing into a place the reader has flown past would land on faded text, so go back to where it is shown.
  sections.forEach((section, i) =>
    section.addEventListener("focusin", (event) => {
      const at = box[i];
      if (!fits.matches || !at || !(event.target instanceof Element && event.target.matches(":focus-visible"))) return;
      if (scrollY < at.top || scrollY > at.top + at.run) lenis.scrollTo(at.top, { immediate: true });
    }),
  );

  let paused = false;
  const toggle = document.querySelector<HTMLButtonElement>("[data-motion-toggle]");
  if (toggle) {
    toggle.hidden = false;
    toggle.addEventListener("click", () => {
      paused = !paused;
      toggle.toggleAttribute("data-paused", paused);
      const label = toggle.querySelector("span");
      if (label) label.textContent = (paused ? toggle.dataset.play : toggle.dataset.pause) ?? "";
    });
  }

  const fits = matchMedia("(min-width: 1024px) and (min-height: 38rem)");
  let last = performance.now();
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const seconds = Math.min(0.25, (now - last) / 1000);
    last = now;
    lenis.raf(now);

    const y = scrollY;
    const enter = box.map((b) => clamp((y + innerHeight - b.top) / innerHeight));
    const hold = box.map((b) => clamp((y - b.top) / b.run));
    let to = 0;
    enter.forEach((e, i) => e > 0 && (to = i));
    const afterGround = sections[to]?.hasAttribute("data-after-ground");
    const from = Math.max(0, afterGround ? to : to - 1);
    const leg = to === 0 || afterGround ? 1 : (enter[to] ?? 1);

    sections.forEach((section, i) => {
      const next = sections[i + 1]?.hasAttribute("data-after-ground") ? 0 : (enter[i + 1] ?? 0);
      const arrived = i === 0 || section.hasAttribute("data-after-ground") ? 1 : ramp(0.6, 0.92, enter[i] ?? 0);
      const h = hold[i] ?? 0;
      const gone = (box[i]?.top ?? 0) + (box[i]?.run ?? 0) + innerHeight <= y;
      section.style.setProperty("--text", (gone ? 0 : arrived * (1 - ramp(0.04, 0.32, next))).toFixed(3));
      section.style.setProperty("--card", ramp(0.08, 0.36, h).toFixed(3));
      section.dataset.step = h > 0.58 ? "done" : "ready";
    });

    const covered = groundTop <= y && groundEnd >= y + innerHeight;
    if (!stage) return;
    if (covered || !fits.matches) return stage.rest();
    stage.render(
      { from, to, leg, holdFrom: hold[from] ?? 0, holdTo: hold[to] ?? 0, travel: y / innerHeight },
      paused ? 0 : seconds,
      seconds,
    );
    if (stage.ready()) root.classList.add("flight-ready");
  };
  requestAnimationFrame(frame);
}
