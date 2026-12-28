import { emailSchema } from "@/lib/auth/schemas";
import type { Patient } from "./data";
import { monthsBetween } from "./dates";
import { toE164 } from "./phone";
import type { ImportMapping } from "./setup-schemas";

export const IMPORT_FIELDS = [
  "ownerName",
  "ownerLastName",
  "email",
  "phone",
  "petName",
  "species",
  "breed",
  "sex",
  "bornOn",
  "weight",
  "microchip",
] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];

/** One cell that stops its row from being imported. "contact" means the row has neither an email nor a phone. */
export type ImportProblem = { row: number; field: ImportField | "contact"; value: string };

export type ImportedPatient = Pick<Patient, "name" | "species" | "breed" | "sex" | "neutered" | "bornOn" | "microchip"> & {
  weightKg: number | null;
  owner: { fullName: string; email: string | null; phone: string | null };
};

/** What is needed to recognise a patient the clinic already has. */
export type KnownPatient = Pick<ImportedPatient, "name" | "microchip"> & { owner: Pick<ImportedPatient["owner"], "email" | "phone"> };

// Column names that clinic software commonly exports, in lower case and without spaces or signs.
const COLUMN_NAMES: Record<ImportField, string> = {
  ownerName: "owner ownername ownerfullname ownerfirstname client clientname clientfullname clientfirstname customer firstname",
  ownerLastName: "ownerlastname clientlastname lastname surname",
  email: "email emailaddress owneremail clientemail",
  phone: "phone phonenumber mobile mobilephone cell cellphone telephone ownerphone clientphone",
  petName: "pet petname patient patientname animal animalname",
  species: "species animaltype",
  breed: "breed",
  sex: "sex gender",
  bornOn: "dateofbirth dob birthdate birthday born",
  weight: "weight weightkg weightlb weightlbs currentweight",
  microchip: "microchip microchipnumber microchipid chip chipnumber",
};

const SPECIES_NAMES: Record<Patient["species"], string> = {
  dog: "dog canine k9 puppy",
  cat: "cat feline kitten",
  rabbit: "rabbit lagomorph bunny",
  bird: "bird avian",
  reptile: "reptile reptilian snake lizard turtle tortoise",
  small_mammal: "smallmammal guineapig hamster gerbil ferret rat mouse chinchilla rodent",
  other: "other",
};

const SEX_CODES = {
  "male null": "m male",
  "male true": "mn nm mc cm maleneutered neuteredmale malecastrated castratedmale",
  "male false": "mi im maleintact intactmale",
  "female null": "f female",
  "female true": "fs sf fn femalespayed spayedfemale femaleneutered",
  "female false": "fi if femaleintact intactfemale",
  "unknown null": "u unknown",
};

const letters = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");

/** The key whose list of names holds this text. */
function lookUp<Key extends string>(names: Record<Key, string>, text: string): Key | undefined {
  return (Object.keys(names) as Key[]).find((key) => names[key].split(" ").includes(letters(text)));
}

/** Guesses which column holds what. The person importing can change every guess. */
export function guessMapping(header: string[], country: string): ImportMapping {
  const fields = header.map((name) => lookUp(COLUMN_NAMES, name));
  const column = (field: ImportField) => (fields.includes(field) ? String(fields.indexOf(field)) : "");
  const weightName = letters(header[fields.indexOf("weight")] ?? "");
  const isUs = country === "US";
  return {
    ...(Object.fromEntries(IMPORT_FIELDS.map((field) => [field, column(field)])) as Record<ImportField, string>),
    dateOrder: isUs ? "mdy" : "dmy",
    weightUnit: weightName.includes("lb") || (isUs && !weightName.includes("kg")) ? "lb" : "kg",
  };
}

/** The dry run: checks every row and imports nothing. `rows` includes the row with the column names. */
export function checkImport(rows: string[][], mapping: ImportMapping, known: KnownPatient[], today: string) {
  const isKnown = duplicateFinder(known);
  const ready: ImportedPatient[] = [];
  const skipped: { row: number; name: string }[] = [];
  const problems: ImportProblem[] = [];

  rows.forEach((cells, index) => {
    if (index === 0 || cells.every((cell) => cell.trim() === "")) return;
    // Counted as a spreadsheet does, where the column names are row 1.
    const row = index + 1;
    const { patient, wrong } = readRow(cells, mapping, today);
    if (wrong.length > 0) problems.push(...wrong.map((problem) => ({ row, ...problem })));
    else if (isKnown(patient)) skipped.push({ row, name: patient.name });
    else ready.push(patient);
  });
  return { ready, skipped, problems };
}

/** Tells whether a pet was seen before, and remembers it when not. The same microchip, or the same name and owner, is the same pet. */
function duplicateFinder(known: KnownPatient[]) {
  const microchips = new Set<string>();
  // By name and contact: whether each of those pets has a microchip.
  const pets = new Map<string, boolean>();

  function isKnown({ name, microchip, owner }: KnownPatient): boolean {
    const keys = [owner.email, owner.phone].filter((contact) => contact !== null).map((contact) => `${name.toLowerCase()} ${contact}`);
    // Two different microchips are two pets, such as a litter that is not named yet.
    const isSame = keys.some((key) => pets.has(key) && !(microchip && pets.get(key)));
    if (microchip ? microchips.has(microchip) || isSame : isSame) return true;
    if (microchip) microchips.add(microchip);
    keys.forEach((key) => pets.set(key, microchip !== null && pets.get(key) !== false));
    return false;
  }
  known.forEach(isKnown);
  return isKnown;
}

function readRow(cells: string[], mapping: ImportMapping, today: string) {
  const wrong: Omit<ImportProblem, "row">[] = [];
  const text = (field: ImportField) => (mapping[field] === "" ? "" : (cells[Number(mapping[field])] ?? "").trim());

  /** Reads an optional cell: empty is fine, but text that cannot be read is a problem. */
  function read<Value>(field: ImportField, parse: (value: string) => Value | null | undefined): Value | null {
    const value = text(field);
    if (value === "") return null;
    const result = parse(value) ?? null;
    if (result === null) wrong.push({ field, value });
    return result;
  }
  function readName(field: ImportField, value: string, max: number): string {
    if (value === "" || value.length > max) wrong.push({ field, value });
    return value;
  }

  const fullName = readName("ownerName", `${text("ownerName")} ${text("ownerLastName")}`.trim(), 100);
  const email = read("email", (value) => emailSchema.safeParse(value).data);
  const phone = read("phone", toE164);
  if (text("email") === "" && text("phone") === "") wrong.push({ field: "contact", value: "" });
  const name = readName("petName", text("petName"), 40);
  if (text("species") === "") wrong.push({ field: "species", value: "" });
  const species = read("species", (value) => lookUp(SPECIES_NAMES, value)) ?? "other";
  const [sex, neutered] = (read("sex", (value) => lookUp(SEX_CODES, value)) ?? "unknown null").split(" ");

  const patient: ImportedPatient = {
    name,
    species,
    breed: text("breed"),
    sex: sex as ImportedPatient["sex"],
    neutered: neutered === "null" ? null : neutered === "true",
    bornOn: read("bornOn", (value) => toBirthDate(value, mapping.dateOrder, today)),
    weightKg: read("weight", (value) => toKg(value, mapping.weightUnit)),
    microchip: read("microchip", (value) => /^\d{9,15}$/.exec(value.replace(/[\s-]/g, ""))?.[0]),
    owner: { fullName, email, phone },
  };
  return { patient, wrong };
}

const OLDEST_PET_MONTHS = 40 * 12;

/** Reads a date in the chosen order, or year first, which can mean only one thing. */
export function toBirthDate(value: string, order: ImportMapping["dateOrder"], today: string): string | null {
  // Some software adds a time, always midnight.
  const [first, second, third, ...rest] = value.split(/[ T]/)[0].split(/[-/.]/);
  if (rest.length > 0 || ![first, second, third].every((part) => /^\d{1,4}$/.test(part ?? ""))) return null;

  const [year, month, day] =
    first.length === 4 ? [first, second, third] : order === "mdy" ? [third, first, second] : [third, second, first];
  const thisYear = Number(today.slice(0, 4));
  const century = year.length === 2 ? (2000 + Number(year) > thisYear ? 1900 : 2000) : 0;
  const date = new Date(Date.UTC(century + Number(year), Number(month) - 1, Number(day)));
  // JavaScript turns February 31 into March 3.
  if (date.getUTCMonth() !== Number(month) - 1 || date.getUTCDate() !== Number(day)) return null;
  const iso = date.toISOString().slice(0, 10);
  return iso <= today && monthsBetween(iso, today) <= OLDEST_PET_MONTHS ? iso : null;
}

const KG_PER_LB = 0.45359237;

function toKg(value: string, unit: ImportMapping["weightUnit"]): number | null {
  if (!/^\d{1,3}([.,]\d+)?$/.test(value)) return null;
  const kg = Number(value.replace(",", ".")) * (unit === "lb" ? KG_PER_LB : 1);
  return kg > 0 && kg < 150 ? Math.round(kg * 1000) / 1000 : null;
}
