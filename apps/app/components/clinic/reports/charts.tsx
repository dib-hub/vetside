import { ChevronRightIcon } from "lucide-react";
import { useId } from "react";
import { cn } from "@/lib/utils";

type Part = { key: string; label: string; fill: string; value: number };

const totalOf = (parts: Part[]) => parts.reduce((sum, { value }) => sum + value, 0);

/** A chart with its title, and the same numbers as a table. The drawing itself is hidden from screen readers. */
export function ChartFigure({
  title,
  about,
  tableLabel,
  head,
  rows,
  className,
  children,
}: {
  title: string;
  about?: string;
  tableLabel: string;
  head: string[];
  /** The first cell names the row. */
  rows: [string, ...number[]][];
  className?: string;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className={cn("flex min-w-0 flex-col gap-4 rounded-lg border border-border bg-card p-4 text-card-foreground md:p-6", className)}
    >
      <div>
        <h2 id={id} className="font-medium text-balance">
          {title}
        </h2>
        {about && <p className="text-sm text-muted-foreground">{about}</p>}
      </div>
      <div aria-hidden className="flex flex-1 flex-col justify-between gap-4">
        {children}
      </div>
      <details className="group/table">
        <summary className="-mx-2 flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-sm px-2 text-sm font-medium transition-colors duration-150 ease-out outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring active:bg-muted active:text-foreground [&::-webkit-details-marker]:hidden">
          <ChevronRightIcon
            aria-hidden
            strokeWidth={1.5}
            className="size-5 shrink-0 text-muted-foreground transition-transform duration-150 ease-out group-open/table:rotate-90"
          />
          {tableLabel}
        </summary>
        <table aria-labelledby={id} className="mt-2 w-full text-sm">
          <thead>
            <tr className="border-b border-input">
              {head.map((label, index) => (
                <th key={label} scope="col" className={cn("py-2 align-bottom font-medium", index === 0 ? "text-left" : "pl-3 text-right")}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map(([name, ...values], row) => (
              <tr key={row}>
                <th scope="row" className="py-2 text-left font-normal">
                  {name}
                </th>
                {values.map((value, index) => (
                  <td key={index} className="py-2 pl-3 text-right tabular-nums">
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

export function Legend({ items }: { items: { key: string; label: string; fill: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {items.map(({ key, label, fill }) => (
        <li key={key} className="flex items-center gap-2">
          <span className={cn("size-3 rounded-sm", fill)} />
          {label}
        </li>
      ))}
    </ul>
  );
}

/** One column for each period or group, its total on top, which is what the last 15% of the height is for. Too many labels are thinned out, first on a phone. */
export function ColumnChart({
  axis,
  columns,
}: {
  axis: string;
  /** `label` stands under the column, `name` is the full one. */
  columns: { key: string; label: string; name: string; parts: Part[] }[];
}) {
  const highest = Math.max(1, ...columns.map(({ parts }) => totalOf(parts)));
  const everyOnPhone = Math.ceil(columns.length / 5);
  const every = Math.ceil(columns.length / 14);
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-muted-foreground">{axis}</p>
      <div className="flex border-b border-input">
        {columns.map(({ key, name, parts }, index) => {
          const total = totalOf(parts);
          return (
            <div key={key} className="group relative flex h-44 min-w-0 flex-1 flex-col items-center justify-end md:h-52">
              <span className="pb-1 text-xs tabular-nums">{total}</span>
              <div
                className="flex w-3/5 max-w-6 shrink-0 flex-col-reverse gap-0.5 group-hover:opacity-90"
                style={{ height: `${(total / highest) * 85}%` }}
              >
                {parts.map(
                  (part) =>
                    part.value > 0 && (
                      <span
                        key={part.key}
                        className={cn("basis-0 last:rounded-t-sm", part.fill)}
                        style={{ flexGrow: part.value }}
                      />
                    ),
                )}
              </div>
              <Tooltip
                name={name}
                parts={parts}
                className={index < columns.length / 3 ? "left-0" : index >= (columns.length * 2) / 3 ? "right-0" : "left-1/2 -translate-x-1/2"}
              />
            </div>
          );
        })}
      </div>
      <div className="flex">
        {columns.map(({ key, label }, index) => (
          <span
            key={key}
            className={cn(
              "flex min-w-0 flex-1 justify-center text-center text-xs text-muted-foreground tabular-nums",
              index % everyOnPhone > 0 && "max-md:invisible",
              index % every > 0 && "invisible",
            )}
          >
            <span className={cn(columns.length > 7 && "whitespace-nowrap")}>{label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** One bar for each name, the longest first, its total at the end. */
export function BarList({ bars }: { bars: { key: string; name: string; parts: Part[] }[] }) {
  const highest = Math.max(1, ...bars.map(({ parts }) => totalOf(parts)));
  return (
    <ul className="flex flex-1 flex-col justify-center gap-6">
      {bars.map(({ key, name, parts }) => {
        const total = totalOf(parts);
        return (
          <li key={key} className="group relative flex flex-col gap-1 text-sm">
            <span className="wrap-break-word">{name}</span>
            <span className="flex items-center gap-2">
              {/* The last tenth is for the number. */}
              <span className="flex h-6 gap-0.5 group-hover:opacity-90" style={{ width: `${(total / highest) * 90}%` }}>
                {parts.map(
                  (part) =>
                    part.value > 0 && (
                      <span
                        key={part.key}
                        className={cn("basis-0 last:rounded-r-sm", part.fill)}
                        style={{ flexGrow: part.value }}
                      />
                    ),
                )}
              </span>
              <span className="tabular-nums">{total}</span>
            </span>
            <Tooltip name={name} parts={parts} className="left-0" />
          </li>
        );
      })}
    </ul>
  );
}

function Tooltip({ name, parts, className }: { name: string; parts: Part[]; className: string }) {
  return (
    <span
      className={cn(
        "absolute bottom-full z-10 hidden flex-col gap-1 rounded-md border border-border bg-popover p-3 text-xs whitespace-nowrap text-popover-foreground group-hover:flex",
        className,
      )}
    >
      <span className="font-medium">{name}</span>
      {parts.map(({ key, label, value, fill }) => (
        <span key={key} className="flex items-center gap-2">
          <span className={cn("size-2 rounded-sm", fill)} />
          {label}
          <span className="ml-auto pl-4 tabular-nums">{value}</span>
        </span>
      ))}
    </span>
  );
}
