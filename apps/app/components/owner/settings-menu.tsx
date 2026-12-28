"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, FileCheck, FolderDown, Hospital, ShieldCheck, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";

const sections = [
  { id: "profile", icon: UserRound },
  { id: "clinics", icon: Hospital },
  { id: "notify", icon: Bell },
  { id: "security", icon: ShieldCheck },
  { id: "consents", icon: FileCheck },
  { id: "your_data", icon: FolderDown },
] as const;

/** Jumps to a part of Settings and marks the part on screen. Beside the page on a wide screen, a row to swipe on a phone. */
export function SettingsMenu() {
  const t = useTranslations("owner.settings");
  const [current, setCurrent] = useState<string>("profile");
  const chosen = useRef(0);
  useEffect(() => {
    const mark = () => {
      if (Date.now() < chosen.current) return; // the last parts can't reach the top, so a chosen one stays marked
      const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
      const seen = sections.filter((s) => (document.getElementById(s.id)?.getBoundingClientRect().top ?? Infinity) < innerHeight / 3);
      setCurrent((atEnd && scrollY > 0 ? sections.at(-1) : seen.at(-1))?.id ?? "profile");
    };
    addEventListener("scroll", mark, { passive: true });
    return () => removeEventListener("scroll", mark);
  }, []);
  return (
    <nav aria-label={t("menu")} className="-mx-4 overflow-x-auto px-4 md:-mx-8 md:px-8 lg:sticky lg:top-28 lg:mx-0 lg:overflow-visible lg:px-0">
      <ul className="flex w-max gap-2 lg:grid lg:w-auto lg:gap-1">
        {sections.map(({ id, icon: Icon }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={current === id ? "true" : undefined}
              onClick={() => { chosen.current = Date.now() + 500; setCurrent(id); }}
              className="flex min-h-11 items-center gap-3 rounded-xl px-4 font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring active:bg-muted aria-[current]:bg-accent aria-[current]:text-accent-foreground max-lg:bg-card lg:min-h-12"
            >
              <Icon aria-hidden className="size-5 shrink-0" strokeWidth={1.5} />
              {t(id)}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
