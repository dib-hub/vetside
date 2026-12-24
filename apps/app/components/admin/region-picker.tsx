"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { COUNTRIES, REGIONS } from "@repo/core/owner/places";
import { LICENSED_BY_REGION } from "@repo/core/rules/engine";
import { useLocale, useTranslations } from "next-intl";
import { aria, Field } from "@/components/shared/field";
import { Button } from "@/components/shared/button";
import { NativeSelect } from "@/components/shared/native-select";
import { regionName } from "@/lib/admin/region-name";

/** `forVisit` leaves out whole countries where a vet is licensed by state: a visit always happens in one of them. */
export function RegionSelect({ id, label, value, onChange, forVisit = false }: { id: string; label: string; value: string; onChange: (code: string) => void; forVisit?: boolean }) {
  const t = useTranslations("admin.rules");
  const locale = useLocale();
  return (
    <Field id={id} label={label} className="w-full max-w-72">
      <NativeSelect {...aria(id)} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{t("choose")}</option>
        <optgroup label={t("countries")}>{COUNTRIES.filter((c) => !forVisit || !LICENSED_BY_REGION.includes(c)).map((c) => <option key={c} value={c}>{regionName(c, locale)}</option>)}</optgroup>
        {Object.entries(REGIONS).map(([country, list]) => <optgroup key={country} label={regionName(country, locale)}>{list.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}</optgroup>)}
      </NativeSelect>
    </Field>
  );
}

export function AddRegion() {
  const t = useTranslations("admin.rules");
  const router = useRouter();
  const [code, setCode] = useState("");
  return (
    <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); if (code) router.push(`/admin/rules?region=${code}`); }}>
      <RegionSelect id="add-region" label={t("open_region")} value={code} onChange={setCode} />
      <Button type="submit" variant="outline" disabled={!code}>{t("open")}</Button>
    </form>
  );
}
