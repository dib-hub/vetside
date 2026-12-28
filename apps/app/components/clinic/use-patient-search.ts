import { useEffect, useState } from "react";
import { findPatients } from "@/lib/actions/clinic/quick-search";

const TYPING_PAUSE_MS = 150;

type Found = Awaited<ReturnType<typeof findPatients>> & { query: string };

/** Searches the clinic's patients while someone types. */
export function usePatientSearch(text: string) {
  const [found, setFound] = useState<Found | null>(null);
  const [attempt, setAttempt] = useState(0);
  const query = text.trim();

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

  const isSearching = query !== "" && found?.query !== query;
  return {
    query,
    isSearching,
    hasFailed: !isSearching && query !== "" && found?.ok === false,
    ...(query !== "" && found?.ok ? found.data : { patients: [], total: 0 }),
    retry() {
      setFound(null);
      setAttempt((previous) => previous + 1);
    },
  };
}
