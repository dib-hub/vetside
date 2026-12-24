import type { ReactNode } from "react";
import { cn } from "cn";

/** A plain table that scrolls inside its own box on small screens. `hide` drops a column on phones. */
export function Table({ label, head, children }: { label: string; head: { text: ReactNode; hide?: boolean; right?: boolean }[]; children: ReactNode }) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className="relative overflow-x-auto border-y focus-visible:outline-2 focus-visible:outline-ring">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-muted-foreground">
            {head.map((h, i) => (
              <th key={i} scope="col" className={cn("px-4 py-3 font-semibold whitespace-nowrap first:pl-0 last:pr-0", h.hide && "max-md:hidden", h.right && "text-right")}>
                {h.text}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">{children}</tbody>
      </table>
    </div>
  );
}

export const Td = ({ children, hide, right, className }: { children: ReactNode; hide?: boolean; right?: boolean; className?: string }) => (
  <td className={cn("px-4 py-3 align-top first:pl-0 last:pr-0", hide && "max-md:hidden", right && "text-right tabular-nums", className)}>{children}</td>
);
