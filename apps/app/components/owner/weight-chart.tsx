import { useFormatter, useTranslations } from "next-intl";
import { fromKg } from "@repo/core/owner/logic";
import { Disclosure } from "@/components/shared/disclosure";
import { Day } from "@/components/shared/time";
import type { RecordItem } from "@/lib/owner/types";
import { EditItem } from "./edit-item";

const W = 320;
const H = 132;
const PAD = 8;

/** One line for one measure. The words around it are HTML, so they keep their size on every screen. */
export function WeightChart({ points, unit }: { points: { item: RecordItem; date: string; kg: number }[]; unit: "kg" | "lb" }) {
  const t = useTranslations("owner.pets");
  const f = useFormatter();
  const data = points.map((p) => ({ item: p.item, date: p.date, time: Date.parse(p.date), value: fromKg(p.kg, unit) }));
  const first = data[0];
  const last = data.at(-1);
  if (!first || !last) return <p className="text-muted-foreground">{t("no_weights")}</p>;

  const month = (date: string) => f.dateTime(new Date(date), { month: "short", year: "numeric", timeZone: "UTC" });
  const label = (value: number) => t("weight_value", { value, unit });
  const latest = (
    <div>
      <p className="font-display text-5xl leading-14 tabular-nums">{label(last.value)}</p>
      <p className="text-muted-foreground"><Day date={last.date} /></p>
    </div>
  );
  if (data.length === 1) return <div className="grid">{latest}<EditItem item={last.item} /></div>;

  const values = data.map((d) => d.value);
  const spread = Math.max(...values) - Math.min(...values) || 1;
  const low = Math.max(0, Math.floor(Math.min(...values) - spread * 0.2));
  const high = Math.ceil(Math.max(...values) + spread * 0.2);
  const x = (time: number) => PAD + ((time - first.time) / (last.time - first.time || 1)) * (W - 2 * PAD);
  const y = (value: number) => PAD + ((high - value) / (high - low)) * (H - 2 * PAD);

  return (
    <div className="grid gap-8">
      {latest}
      <div className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-2 gap-y-1 text-sm text-muted-foreground tabular-nums">
        <div aria-hidden className="relative">
          {[high, low].map((v) => <span key={v} className="absolute right-0 -translate-y-1/2" style={{ top: `${(y(v) / H) * 100}%` }}>{label(v)}</span>)}
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t("weight_summary", { first: label(first.value), last: label(last.value), count: data.length })} className="w-full overflow-visible">
          {[high, low].map((v) => <line key={v} x1={PAD} x2={W - PAD} y1={y(v)} y2={y(v)} className="stroke-border" />)}
          <polyline points={data.map((d) => `${x(d.time)},${y(d.value)}`).join(" ")} fill="none" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" className="stroke-primary" />
          {data.map((d, i) => <circle key={i} cx={x(d.time)} cy={y(d.value)} r={d === last ? 5 : 4} strokeWidth={1.5} className="fill-primary stroke-background" />)}
        </svg>
        <p aria-hidden className="col-start-2 flex justify-between"><span>{month(first.date)}</span><span>{month(last.date)}</span></p>
      </div>
      <Disclosure label={t("weight_list")}>
        <table className="w-full text-sm tabular-nums">
          <thead className="sr-only"><tr><th scope="col">{t("date")}</th><th scope="col">{t("weight")}</th><th scope="col">{t("change")}</th></tr></thead>
          <tbody>{data.toReversed().map((d, i) => <tr key={i} className="border-t"><td className="py-2"><Day date={d.date} /></td><td className="py-2 text-right font-medium">{label(d.value)}</td><td className="w-16 text-right"><EditItem item={d.item} /></td></tr>)}</tbody>
        </table>
      </Disclosure>
    </div>
  );
}
