import type { ReactNode } from "react";

export function Tile({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="grid content-start gap-1 bg-card p-6 max-lg:last:odd:col-span-2 lg:last:nth-[4n+3]:col-span-2">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-display text-4xl tabular-nums">{value}</p>
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
    </div>
  );
}

/** Figures side by side in one rounded strip. */
export const Tiles = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl bg-border lg:grid-cols-4">{children}</div>;
