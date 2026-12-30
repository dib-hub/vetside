/** The demo request: two short steps in a dialog, with a card beside them that fills in as the visitor answers. */
export function startBooking(dialog: HTMLDialogElement) {
  const form = dialog.querySelector("form");
  const sky = dialog.querySelector<HTMLElement>("[data-sky]");
  const days = dialog.querySelector<HTMLElement>("[data-days]");
  if (!form || !sky || !days) return;
  const text = JSON.parse(dialog.dataset.text ?? "{}") as { errors: Record<string, string>; sending: string; card: Record<string, string> };
  const steps = [...form.querySelectorAll<HTMLElement>("[data-step]")];
  const labels = [...form.querySelectorAll<HTMLElement>(".book-steps li")];
  const send = form.querySelector<HTMLButtonElement>("[data-send]");
  const sendText = send?.querySelector("span");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let sent = false;
  let opener: HTMLElement | undefined;

  const chosen = (name: string) => form.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`);
  const field = (name: string) => form.querySelector<HTMLInputElement>(`#book-${name}`);
  const show = (name: string, value: string | undefined) => {
    const el = dialog.querySelector(`[data-show="${name}"]`);
    if (el && value !== undefined) el.textContent = value;
  };

  /** The next ten weekdays, starting tomorrow. */
  const fillDays = () => {
    const day = new Date();
    const found: Date[] = [];
    while (found.length < 10) {
      day.setDate(day.getDate() + 1);
      if (day.getDay() % 6) found.push(new Date(day));
    }
    days.replaceChildren(
      ...found.map((date) => {
        const label = document.createElement("label");
        label.className = "pick pick-day";
        const input = Object.assign(document.createElement("input"), { type: "radio", name: "day", value: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}` });
        input.dataset.name = date.toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long" });
        input.setAttribute("aria-label", input.dataset.name);
        const parts: [string, string][] = [["text-sm", date.toLocaleDateString("en", { weekday: "short" })], ["font-display text-2xl leading-none", String(date.getDate())], ["text-sm", date.toLocaleDateString("en", { month: "short" })]];
        label.append(input, ...parts.map(([className, textContent]) => Object.assign(document.createElement("span"), { className, textContent, ariaHidden: "true" })));
        return label;
      }),
    );
  };

  const refresh = () => {
    const time = chosen("time");
    show("day", chosen("day")?.dataset.name ?? text.card.day);
    show("time", time ? `${time.dataset.name}, ${time.dataset.hours}` : "");
    show("name", field("name")?.value.trim() || text.card.who);
    show("clinic", field("clinic")?.value.trim() || text.card.clinic);
    show("topic", chosen("topic")?.dataset.name);
    if (time) sky.dataset.sky = time.value;
  };

  const fail = (name: string, failed: boolean) => {
    const box = form.querySelector<HTMLElement>(`[data-error="${name}"]`);
    if (box) {
      box.hidden = !failed;
      const words = box.querySelector("span");
      if (words) words.textContent = failed ? (text.errors[name] ?? "") : "";
    }
    if (failed) field(name)?.setAttribute("aria-invalid", "true");
    else field(name)?.removeAttribute("aria-invalid");
    return failed;
  };
  const wrong = (name: string) => {
    const input = field(name);
    return !input || !input.value.trim() || !input.checkValidity();
  };

  const go = (step: number) => {
    steps.forEach((el, i) => (el.hidden = i !== step));
    labels.forEach((el, i) => {
      if (i === step) el.setAttribute("aria-current", "step");
      else el.removeAttribute("aria-current");
      el.toggleAttribute("data-done", i < step);
    });
    steps[step]?.querySelector<HTMLElement>("h3, .book-input, input:checked, input")?.focus();
    dialog.scrollTop = 0;
  };

  const close = async () => {
    if (!dialog.open || dialog.hasAttribute("data-closing")) return;
    if (!calm.matches) {
      dialog.setAttribute("data-closing", "");
      await Promise.allSettled(dialog.getAnimations().map((animation) => animation.finished));
      dialog.removeAttribute("data-closing");
    }
    dialog.close();
    opener?.focus({ preventScroll: true });
  };

  const open = (from: HTMLElement) => {
    opener = from;
    const button = from.getBoundingClientRect();
    if (sent) form.reset();
    sent = false;
    const before = chosen("day")?.value;
    fillDays();
    const again = before && days.querySelector<HTMLInputElement>(`input[value="${before}"]`);
    if (again) again.checked = true;
    // Start the demo with what the visitor was just looking at.
    const middle = document.elementsFromPoint(innerWidth / 2, innerHeight / 2);
    const topic = (from.closest("[data-topic]") ?? middle.map((el) => el.closest("[data-topic]")).find(Boolean))?.getAttribute("data-topic");
    const option = topic && form.querySelector<HTMLInputElement>(`input[name="topic"][value="${topic}"]`);
    if (option) option.checked = true;
    refresh();
    dialog.showModal();
    go(0);
    // It opens out of the button that was pressed.
    const box = dialog.getBoundingClientRect();
    dialog.style.setProperty("--x", `${button.left + button.width / 2 - box.left}px`);
    dialog.style.setProperty("--y", `${button.top + button.height / 2 - box.top}px`);
  };

  dialog.querySelector("[data-zone]")!.textContent = Intl.DateTimeFormat().resolvedOptions().timeZone.replaceAll("_", " ");
  for (const button of document.querySelectorAll<HTMLElement>("[data-book]"))
    button.addEventListener("click", (event) => {
      if (event instanceof MouseEvent && (event.ctrlKey || event.metaKey || event.shiftKey)) return;
      event.preventDefault();
      open(button);
    });
  dialog.querySelectorAll("[data-close]").forEach((button) => button.addEventListener("click", close));
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    void close();
  });
  dialog.addEventListener("click", (event) => event.target === dialog && void close());

  form.addEventListener("input", (event) => {
    refresh();
    // A field stops complaining as soon as it is right.
    if (event.target instanceof HTMLInputElement && event.target.hasAttribute("aria-invalid") && !wrong(event.target.name)) fail(event.target.name, false);
    if (chosen("day")) fail("day", false);
  });
  form.querySelector("[data-next]")?.addEventListener("click", () => {
    if (fail("day", !chosen("day"))) days.querySelector("input")?.focus();
    else go(1);
  });
  form.querySelector("[data-back]")?.addEventListener("click", () => go(0));

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (steps[0] && !steps[0].hidden) return form.querySelector<HTMLButtonElement>("[data-next]")?.click();
    const failed = ["name", "clinic", "email"].filter((name) => fail(name, wrong(name)));
    if (failed[0]) return field(failed[0])?.focus();
    const { endpoint } = dialog.dataset;
    if (!endpoint) return go(2);
    fail("send", false);
    const label = sendText?.textContent ?? "";
    if (send) send.disabled = true;
    if (sendText) sendText.textContent = text.sending;
    try {
      const body = { ...Object.fromEntries(new FormData(form)), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone };
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) });
      if (!response.ok) throw new Error(`Demo request: ${response.status}`);
      sent = true;
      go(2);
    } catch (error) {
      console.error(error);
      fail("send", true);
    } finally {
      if (send) send.disabled = false;
      if (sendText) sendText.textContent = label;
    }
  });
}
