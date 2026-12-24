import type messages from "@/messages/en-US.json";

/** ISO 3166 codes such as "GB" or "US-CA". Their names are under "regions" in the messages. */
export type RegionCode = keyof typeof messages.regions;

// The countries that have rule rows in the spec (page 7). A country with a list here also needs a state or province.
const SUBDIVISIONS = {
  US: "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY",
  CA: "AB BC MB NB NL NS NT NU ON PE QC SK YT",
} as const;

export const COUNTRIES = ["US", "CA", "GB", "BE", "CZ", "DE", "DK", "ES", "FR", "IE", "NL", "PT"] as const;
export type Country = (typeof COUNTRIES)[number];

/** States or provinces, or an empty list when the country alone decides the rules. */
export function subdivisionsOf(country: string): RegionCode[] {
  if (country !== "US" && country !== "CA") return [];
  return SUBDIVISIONS[country].split(" ").map((code) => `${country}-${code}` as RegionCode);
}

/** Every region a licence can cover: states and provinces, or the whole country. */
export const LICENSE_REGIONS = COUNTRIES.flatMap((country): RegionCode[] => {
  const subdivisions = subdivisionsOf(country);
  return subdivisions.length > 0 ? subdivisions : [country];
});
