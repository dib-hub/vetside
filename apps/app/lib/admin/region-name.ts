import { REGIONS } from "@repo/core/owner/places";

/** "California, US" for US-CA, "France" for FR. Unknown codes are shown as they are. */
export function regionName(code: string, locale: string) {
  const country = code.slice(0, 2);
  const known = REGIONS[country]?.find((r) => r.code === code)?.name;
  if (known) return `${known}, ${country}`;
  return code.includes("-") ? code : (new Intl.DisplayNames([locale], { type: "region" }).of(country) ?? code);
}
