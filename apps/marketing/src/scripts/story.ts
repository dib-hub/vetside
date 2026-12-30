import Lenis from "lenis";
import "lenis/dist/lenis.css";
import type { Paper } from "./papers";
import { clamp, mix, ramp, token, unrolled } from "./shared";
import type { ShotSource } from "./stage";
import { startTravel } from "./travel";

/**
 * Runs only on a wide screen with a mouse and motion allowed; the page script decides. Everyone else keeps the page as
 * it is written: photographs, words and product screens, stacked.
 */
export async function startStory(host: HTMLElement, acts: HTMLElement[], papers: Paper[]) {
  const root = document.documentElement;
  const [{ createStage }] = await Promise.all([import("./stage"), document.fonts.load(`600 100px ${token("--font-mona")}`)]);
  const sources = acts.map(({ dataset }): ShotSource => {
    const [x = 0.5, y = 0.5] = (dataset.focus ?? "").split(" ").filter(Boolean).map(Number);
    return { kind: (dataset.scene ?? "film") as ShotSource["kind"], file: dataset.file, scrub: "scrub" in dataset, focus: [x, y], relief: Number(dataset.relief ?? 0), drop: Number(dataset.drop ?? 0) };
  });
  const stage = await createStage(host, sources, papers);

  const lenis = new Lenis({ autoRaf: false, lerp: 0.085 });
  const fits = matchMedia("(min-width: 1024px) and (min-height: 38rem)");
  const minutes = acts.map((act) => Number(act.dataset.minute));
  const dawn = Number(host.dataset.dawn);
  const clock = document.querySelector<HTMLElement>("[data-clock]");
  const line = document.querySelector<HTMLElement>("[data-rail-line]");
  const stops = [...document.querySelectorAll<HTMLElement>("[data-chapter]")];

  // Anything that waits for its moment says when: data-at and data-until are shares of the act's scroll.
  const cues = acts.map((act) =>
    [...act.querySelectorAll<HTMLElement>("[data-at]")].map((el) => ({ el, at: Number(el.dataset.at), until: Number(el.dataset.until ?? 2) })),
  );
  const pins = acts.map((act) =>
    [...act.querySelectorAll<HTMLElement>("[data-pin]")].map((el) => {
      const [x = 0, y = 0, depth = 0] = (el.dataset.pin ?? "").split(" ").map(Number);
      return { el, x, y, depth };
    }),
  );
  const call = document.querySelector<HTMLElement>("[data-slot='call']");
  const sheet = document.querySelector<HTMLElement>("[data-slot='sheet']");
  const row = document.querySelector<HTMLElement>("[data-slot='row']");
  const letterAct = acts.findIndex((act) => sheet && act.contains(sheet));
  const places = [...document.querySelectorAll<HTMLElement>("[data-slot='paper']")];
  const rect = (el: Element) => {
    const { left, top, width, height } = el.getBoundingClientRect();
    return { x: left, y: top, w: width, h: height };
  };

  const ground = document.getElementById("ground");
  let groundTop = Infinity;
  let box: { top: number; run: number }[] = [];
  let marks: number[] = [];
  const measure = () => {
    groundTop = ground?.offsetTop ?? Infinity;
    box = acts.map((act) => ({ top: act.offsetTop, run: act.offsetHeight }));
    marks = stops.map((stop) => stop.getBoundingClientRect().top + scrollY);
  };
  measure();
  new ResizeObserver(measure).observe(document.body);
  // Tabbing into an act the reader has passed would land on faded words, so go back to where they are shown.
  acts.forEach((act, i) =>
    act.addEventListener("focusin", (event) => {
      const at = box[i];
      if (!fits.matches || !at || event.target === act || !(event.target instanceof Element && event.target.matches(":focus-visible"))) return;
      if (scrollY < at.top || scrollY > at.top + at.run - innerHeight) lenis.scrollTo(at.top + innerHeight * 0.3, { immediate: true });
    }),
  );

  let paused = false;
  const toggle = document.querySelector<HTMLButtonElement>("[data-motion-toggle]");
  if (toggle) {
    toggle.hidden = false;
    toggle.addEventListener("click", () => {
      paused = !paused;
      root.toggleAttribute("data-paused", paused);
      toggle.setAttribute("aria-label", (paused ? toggle.dataset.play : toggle.dataset.pause) ?? "");
    });
  }

  let last = performance.now();
  const draw = (now: number) => {
    const seconds = Math.min(0.25, (now - last) / 1000);
    last = now;
    lenis.raf(now);
    const y = scrollY;
    const vh = innerHeight;

    // The wedge fills one step per stop, whatever the length of the act behind it.
    let stop = 0;
    marks.forEach((top, i) => y + vh * 0.5 >= top && (stop = i));
    const start = marks[stop] ?? 0;
    const next = marks[stop + 1] ?? root.scrollHeight - vh * 0.5;
    line?.style.setProperty("--at", (stop + clamp((y + vh * 0.5 - start) / (next - start))).toFixed(3));

    // An act hands over to the next one a little before its scroll ends, and the change finishes a little after.
    const enter = box.map((b, i) => (i ? clamp((y - b.top + vh * 1.15) / (vh * 1.4)) : 1));
    const hold = box.map((b, i) => {
      const from = b.top + (i ? vh * 0.25 : 0);
      return clamp((y - from) / Math.max(1, b.top + b.run - vh * 1.15 - from));
    });
    let to = 0;
    enter.forEach((e, i) => e > 0 && (to = i));
    const leg = enter[to] ?? 1;
    const from = leg < 1 ? Math.max(0, to - 1) : to;
    const h = hold[to] ?? 0;

    const covered = groundTop <= y;
    const minute = (i: number) => minutes[i] ?? 0;
    const time = to === acts.length - 1 ? mix(minute(to), dawn, ramp(0, 0.5, h)) : minute(to) + Math.min(3, (minute(to + 1) - minute(to)) * 0.4) * h;
    const before = minute(to - 1) + Math.min(3, (minute(to) - minute(to - 1)) * 0.4);
    const shown = covered ? dawn : leg < 1 ? mix(before, minute(to), leg) : time;
    if (clock) {
      const m = Math.floor(shown) % 1440;
      const text = `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")} ${m < 720 ? "AM" : "PM"}`;
      if (clock.textContent !== text) clock.textContent = text;
    }
    root.toggleAttribute("data-day", covered || (to === acts.length - 1 && h > 0.23));
    root.toggleAttribute("data-ground", covered);
    if (covered || !fits.matches) return stage.rest();

    Object.assign(stage.slots, { call: call && rect(call), sheet: sheet && rect(sheet), papers: places.map(rect) });
    if (row && to === acts.length - 1) row.style.transform = `translateX(${(-ramp(0.34, 1, h) * Math.max(0, row.scrollWidth - innerWidth)).toFixed(1)}px)`;
    acts.forEach((act, i) => {
      const words = i < to - 1 || i > to ? 0 : i === to ? (to ? (to === letterAct ? ramp(0.24, 0.44, leg) : ramp(0.8, 1, leg)) : 1) : leg < 1 ? 1 - ramp(0, 0.16, leg) : 0;
      act.style.setProperty("--words", words.toFixed(3));
      act.toggleAttribute("data-live", words > 0.5);
      act.style.setProperty("--hold", (hold[i] ?? 0).toFixed(3));
      if (!words) return;
      for (const { el, at, until } of cues[i] ?? []) el.toggleAttribute("data-on", (hold[i] ?? 0) >= at && (hold[i] ?? 0) < until);
    });

    // The letter's words appear on the paper as the stage unrolls it.
    if (sheet) {
      // Signed, it leaves upwards, and the wall of the next act comes down behind it.
      const up = from === letterAct && leg < 1 && to > from ? ramp(0.02, 0.8, leg) : 0;
      sheet.style.visibility = to === letterAct || (from === letterAct && up < 1) ? "visible" : "hidden";
      sheet.style.transform = up ? `perspective(70rem) translateY(${(up * -115).toFixed(1)}vh) rotateX(${(up * 34).toFixed(1)}deg) rotateZ(${(up * -8).toFixed(1)}deg)` : "";
    }
    const rolled = to === letterAct ? 1 - unrolled(leg) : 0;
    if (sheet) sheet.style.clipPath = rolled ? `inset(-1rem -1rem calc(${(rolled * 100).toFixed(2)}% + ${Math.min(1.5, rolled * 9).toFixed(2)}rem) -1rem)` : "";
    stage.render({ from, to, leg, hold, clock: from ? shown : minute(0) }, paused ? 0 : seconds, seconds);
    for (const i of new Set([from, to]))
      for (const { el, x, y: up, depth } of pins[i] ?? []) {
        const [left, top] = stage.spot(i, x, up, depth);
        el.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
      }
    if (stage.ready()) root.classList.add("story-ready");
  };
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    draw(now);
  };
  requestAnimationFrame(frame);

  startTravel(
    (goal) => {
      lenis.scrollTo(goal, { immediate: true, force: true });
      // Twice: the first settles the words' places, the second pins to them. The browser then photographs the finished view.
      draw(performance.now());
      draw(performance.now());
    },
    (goal) => lenis.scrollTo(goal, { duration: 1.4, easing: (t) => 1 - (1 - t) ** 4 }),
  );
}
