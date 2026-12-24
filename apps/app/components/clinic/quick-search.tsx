"use client";

import { SearchIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Dialog } from "radix-ui";
import { useEffect, useRef, useState } from "react";
import { FieldError, TextField } from "@/components/shared/form-fields";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { findPatients } from "@/lib/actions/clinic/quick-search";
import { formatPhone } from "@/lib/clinic/phone";
import { cn } from "@/lib/utils";
import type { NavScreen } from "./console-nav";

const TYPING_PAUSE_MS = 150;

/** Holds the one search window, which the sidebar, the small-screen bar and Ctrl+K or Cmd+K open. */
export function QuickSearchProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      event.preventDefault();
      // Another window may be asking a question, so do not cover it.
      if (!document.querySelector("[role=dialog], [role=alertdialog]")) setIsOpen(true);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <Dialog.Root open={isOpen} onOpenChange={setIsOpen}>
      {children}
    </Dialog.Root>
  );
}

export function QuickSearchButton({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <Dialog.Trigger
      aria-keyshortcuts="Control+K Meta+K"
      className={cn(
        "inline-flex min-h-11 min-w-11 items-center justify-center gap-3 rounded-md border text-sm transition-colors duration-150 ease-out outline-none focus-visible:ring-2",
        className,
      )}
    >
      <SearchIcon aria-hidden strokeWidth={1.5} className="size-5 shrink-0" />
      {children}
    </Dialog.Trigger>
  );
}

export function QuickSearchWindow({ screens }: { screens: NavScreen[] }) {
  const t = useTranslations();
  const openedFrom = useRef<Element | null>(null);
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-inverse/60 transition-opacity duration-200 ease-out starting:opacity-0" />
      <Dialog.Content
        className="fixed inset-x-4 top-4 z-50 mx-auto flex max-h-[calc(100dvh-2rem)] max-w-xl flex-col gap-4 overflow-y-auto overscroll-contain rounded-lg border border-border bg-popover p-4 text-popover-foreground outline-none md:top-24 md:max-h-[calc(100dvh-8rem)]"
        onOpenAutoFocus={() => {
          openedFrom.current = document.activeElement;
        }}
        onCloseAutoFocus={(event) => {
          // There are two buttons, and the shortcut opens this from anywhere.
          event.preventDefault();
          if (openedFrom.current instanceof HTMLElement) openedFrom.current.focus();
        }}
      >
        <Dialog.Title className="sr-only">{t("quickSearch.title")}</Dialog.Title>
        <Dialog.Description className="sr-only">{t("quickSearch.about")}</Dialog.Description>
        <SearchForm screens={screens} />
        <Dialog.Close
          aria-label={t("common.close")}
          className="absolute top-1 right-1 inline-flex size-11 items-center justify-center rounded-md outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring active:bg-muted active:text-foreground"
        >
          <XIcon aria-hidden strokeWidth={1.5} className="size-5" />
        </Dialog.Close>
      </Dialog.Content>
    </Dialog.Portal>
  );
}

type Found = Awaited<ReturnType<typeof findPatients>> & { query: string };

function SearchForm({ screens }: { screens: NavScreen[] }) {
  const t = useTranslations();
  const area = useRef<HTMLFormElement>(null);
  const [text, setText] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  // Enter pressed before the results came: open the first one when they do.
  const [isWaiting, setIsWaiting] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const query = text.trim();
  const isSearching = query !== "" && found?.query !== query;
  const hasFailed = !isSearching && query !== "" && found?.ok === false;
  const openFirst = () => area.current?.querySelector("a")?.click();

  useEffect(() => {
    if (query === "") return;
    let isCurrent = true;
    const timer = setTimeout(async () => {
      const result = await findPatients(query).catch(() => ({ ok: false, error: "failed" }) as const);
      if (isCurrent) setFound({ ...result, query });
    }, TYPING_PAUSE_MS);
    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [query, attempt]);

  useEffect(() => {
    if (isWaiting && !isSearching) openFirst();
  }, [isWaiting, isSearching]);

  const { patients, total } = query !== "" && found?.ok ? found.data : { patients: [], total: 0 };
  const shownScreens = screens.filter(({ key }) =>
    t(`console.screens.${key}`).toLowerCase().includes(query.toLowerCase()),
  );
  const count = total + shownScreens.length;

  /** The arrow keys walk through the search box and the results. */
  function onKeyDown(event: React.KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    // The rows on screen still belong to the search before this one.
    if (isSearching) return;
    const stops = [...(area.current?.querySelectorAll<HTMLElement>("input, a") ?? [])];
    stops[stops.findIndex((stop) => stop === document.activeElement) + step]?.focus();
  }

  return (
    <form
      ref={area}
      role="search"
      onKeyDown={onKeyDown}
      onSubmit={(event) => {
        event.preventDefault();
        if (isSearching) setIsWaiting(true);
        else if (hasFailed) {
          setFound(null);
          setAttempt(attempt + 1);
          // The button that was pressed goes with the error.
          area.current?.querySelector("input")?.focus();
        } else openFirst();
      }}
      className="flex flex-col gap-4"
    >
      <TextField
        label={t("quickSearch.label")}
        hint={t("patients.searchHint")}
        type="search"
        autoComplete="off"
        maxLength={100}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setIsWaiting(false);
        }}
      />
      <p role="status" className="sr-only">
        {query !== "" && t(isSearching ? "quickSearch.searching" : "quickSearch.results", { count })}
      </p>

      {isSearching && patients.length === 0 && <Skeleton className="h-24" />}
      {hasFailed && (
        <div className="flex flex-col items-start gap-3">
          <FieldError>{t("quickSearch.failed")}</FieldError>
          <Button type="submit" variant="outline">
            {t("common.tryAgain")}
          </Button>
        </div>
      )}
      {!isSearching && query !== "" && found?.ok && count === 0 && (
        <p className="px-3 text-sm wrap-anywhere">{t("quickSearch.empty", { query })}</p>
      )}

      {patients.length > 0 && (
        <Results title={t("quickSearch.patients")}>
          {patients.map(({ id, name, species, breed, owner }) => (
            <Result key={id} href={`/clinic/patients/${id}`} className="max-sm:flex-col max-sm:items-start">
              <span className="min-w-0 wrap-break-word">
                <span className="block font-medium">{name}</span>
                <span className="block text-muted-foreground">
                  {t("patients.petDetails", { species: t(`species.${species}`), breed })}
                </span>
              </span>
              <span className="min-w-0 wrap-break-word sm:text-right">
                <span className="block">{owner.fullName}</span>
                <span className="block text-muted-foreground tabular-nums">{formatPhone(owner.phone)}</span>
              </span>
            </Result>
          ))}
          {total > patients.length && (
            <Result href={`/clinic/patients?q=${encodeURIComponent(query)}`}>
              <span className="font-medium text-primary">{t("quickSearch.allMatches", { count: total })}</span>
            </Result>
          )}
        </Results>
      )}
      {shownScreens.length > 0 && (
        <Results title={t("quickSearch.screens")}>
          {shownScreens.map(({ key, href }) => (
            <Result key={key} href={href}>
              {t(`console.screens.${key}`)}
            </Result>
          ))}
        </Results>
      )}
    </form>
  );
}

function Results({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="px-3 pb-1 text-sm text-muted-foreground">{title}</h2>
      <ul>{children}</ul>
    </section>
  );
}

function Result({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return (
    <li>
      <Dialog.Close asChild>
        <Link
          href={href}
          className={cn(
            "flex min-h-11 items-center justify-between gap-x-4 rounded-md px-3 py-2 text-sm transition-colors duration-150 ease-out outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring active:bg-muted active:text-foreground",
            className,
          )}
        >
          {children}
        </Link>
      </Dialog.Close>
    </li>
  );
}
