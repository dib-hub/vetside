import type { ReactNode } from "react";

export function Tile({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="grid content-start gap-1 bg-inverse p-6 text-inverse-foreground max-lg:last:odd:col-span-2 lg:last:nth-[4n+3]:col-span-2">
      <p className="text-sm text-inverse-foreground/80">{label}</p>
      <p className="font-display text-4xl text-highlight tabular-nums">{value}</p>
      {note && <p className="text-sm text-inverse-foreground/80">{note}</p>}
    </div>
  );
}

/** Figures side by side, lit on one strip of film. */
export const Tiles = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl bg-input lg:grid-cols-4">{children}</div>;
