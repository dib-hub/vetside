import { useFormatter } from "next-intl";

export function Money({ cents, currency }: { cents: number; currency: string }) {
  const f = useFormatter();
  return <span className="tabular-nums">{f.number(cents / 100, { style: "currency", currency })}</span>;
}
