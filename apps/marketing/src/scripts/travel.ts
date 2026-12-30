type Move = (goal: HTMLElement) => void;

let jump: Move;
let glide: Move;

/**
 * Menu links. A near section is scrolled to. A far one would rush the reader past everything between, so the page
 * dissolves instead: the old view moves off, the new one settles in from the same direction (see `travel` in global.css).
 * The story hands over its own two ways to move, because its scenes have to be drawn before they can be shown.
 */
export function startTravel(toJump: Move, toGlide: Move = (goal) => goal.scrollIntoView()) {
  if (!jump) document.addEventListener("click", onClick);
  jump = toJump;
  glide = toGlide;
}

function onClick(event: MouseEvent) {
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href^='#']") : null;
  const goal = link && document.getElementById(link.hash.slice(1));
  if (!link || !goal || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  history.pushState(null, "", link.hash);
  // What the browser's own jump would have done: the next Tab starts from here.
  const arrive = () => {
    if (!goal.hasAttribute("tabindex")) goal.tabIndex = -1;
    goal.focus({ preventScroll: true });
  };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    jump(goal);
    return arrive();
  }
  const way = goal.getBoundingClientRect().top;
  if (Math.abs(way) < innerHeight * 1.6 || !document.startViewTransition) {
    glide(goal);
    return arrive();
  }
  document.documentElement.dataset.travel = way > 0 ? "down" : "up";
  const change = document.startViewTransition(() => {
    jump(goal);
    arrive();
  });
  change.finished.finally(() => delete document.documentElement.dataset.travel);
}
