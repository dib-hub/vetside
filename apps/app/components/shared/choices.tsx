import type { ReactNode } from "react";
import { Problem } from "./problem";

/** One choice from a few, as large tappable options. `error` is the finished text. */
export function Choices<T extends string>({ legend, name, options, value, onChange, stacked, hideLegend, error }: { legend: ReactNode; name: string; options: { value: T; label: ReactNode; note?: ReactNode }[]; value: T | null; onChange: (value: T) => void; stacked?: boolean; hideLegend?: boolean; error?: string }) {
  return (
    <fieldset role="radiogroup" aria-invalid={Boolean(error)} aria-describedby={error && `${name}-problem`} className="grid min-w-0 gap-2">
      <legend className={hideLegend ? "sr-only" : "mb-2 text-sm font-medium"}>{legend}</legend>
      <div className={stacked ? "grid gap-2" : "flex flex-wrap gap-2"}>
        {options.map((o) => (
          <label
            key={o.value}
            className="relative flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl border border-input bg-card px-4 py-2 hover:bg-muted active:bg-muted has-checked:border-primary has-checked:bg-accent has-checked:text-accent-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
          >
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" />
            <span className="font-medium">{o.label}</span>
            {o.note && <span className="text-sm text-muted-foreground tabular-nums">{o.note}</span>}
          </label>
        ))}
      </div>
      {error && <Problem id={`${name}-problem`}>{error}</Problem>}
    </fieldset>
  );
}
