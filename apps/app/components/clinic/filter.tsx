"use client";

import { useSearchParams } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { NativeSelect } from "@/components/ui/native-select";

export type Option = { id: string; name: string };

/** Filters kept in the URL, so a filtered view can be linked to and survives a reload. An empty value clears one. */
export function useUrlFilters() {
  const searchParams = useSearchParams();

  function setFilters(next: Partial<Record<string, string>>) {
    // Not `searchParams`: it lags behind, and a second quick change would drop the first.
    const params = new URLSearchParams(window.location.search);
    for (const [name, value] of Object.entries(next)) {
      if (value) params.set(name, value);
      else params.delete(name);
    }
    // Filtering needs nothing from the server, so only the URL changes.
    window.history.replaceState(null, "", params.size > 0 ? `?${params}` : window.location.pathname);
  }

  return [searchParams, setFilters] as const;
}

/** A filter that is typed. Kept here as well as in the URL, which updates a moment late and would undo each typed key. */
export function useTypedFilter(name: string) {
  const [searchParams, setFilters] = useUrlFilters();
  const [value, setValue] = useState(searchParams.get(name) ?? "");

  // A link can change the address of this screen, also while Next keeps it in memory out of sight.
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address changed outside this component
    setValue(new URLSearchParams(window.location.search).get(name) ?? "");
  }, [name, searchParams]);

  function change(next: string) {
    setValue(next);
    setFilters({ [name]: next });
  }
  return [value, change] as const;
}

export function Filter({
  id,
  label,
  allLabel,
  options,
  value,
  onChange,
}: {
  id: string;
  label: string;
  /** Leave out when one option must be chosen. */
  allLabel?: string;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex min-w-36 flex-1 flex-col gap-2 sm:w-44 sm:flex-none">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <NativeSelect id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        {allLabel && <option value="">{allLabel}</option>}
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}
