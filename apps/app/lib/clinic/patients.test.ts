import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import messages from "@/messages/en-US.json";
import { parseCsv, readCsv } from "./csv";
import { getPatientRecord, getPatients, getRules, type RecordItem } from "./data";
import { monthsBetween } from "./dates";
import { checkImport, guessMapping, type KnownPatient, toBirthDate } from "./import";
import { splitRecord } from "./patient-record";
import { searchPatients } from "./patient-search";
import { rulesFor } from "./rules";
import { importMappingSchema } from "./setup-schemas";

const TODAY = "2027-01-14";

test("a pet is hidden once its owner stops sharing records", async () => {
  const names = (await getPatients()).map(({ name }) => name);
  expect(names).toContain("Pepper");
  expect(names).not.toContain("Whiskers");
});

test("patients are found by pet, owner, phone or microchip", async () => {
  const patients = await getPatients();
  const find = (query: string) => searchPatients(patients, query).map(({ name }) => name);
  expect(find("  ")).toHaveLength(patients.length);
  expect(find("grace")).toEqual(["Nala", "Pepper"]);
  expect(find("liu pepper")).toEqual(["Pepper"]);
  expect(find("jose alvarez")).toEqual(["Pascal"]);
  // Juniper's owner is Elena Petrova; a pet's own name comes first.
  expect(find("pe")).toEqual(["Peanut", "Pearl", "Pepper", "Juniper"]);
  for (const phone of ["(415) 555-0103", "+1 415 555 0103", "0103"]) expect(find(phone)).toEqual(["Olive"]);
  expect(find("999 0000 0010 0038")).toEqual(["Olive"]);
  expect(find("nobody")).toEqual([]);
});

test("an item nobody confirmed never becomes a fact", async () => {
  const pepper = splitRecord(await getPatientRecord("70000000-0000-4000-8000-000000000010"), TODAY);
  expect(pepper.allergies.map(({ name }) => name)).toEqual(["Penicillin"]);
  expect(pepper.unconfirmed.map(({ name }) => name)).toEqual(["Blood panel", "Chicken"]);
  expect(pepper.timeline.filter(({ source, confirmedOn }) => source !== "clinic" && !confirmedOn)).toEqual([]);
  // The painkiller ended in October.
  expect(pepper.medicines.map(({ name }) => name)).toEqual(["Glucosamine chew"]);
});

test("a medicine is current through its last day", () => {
  const medicine = { source: "clinic", confirmedOn: null, kind: "medicine", date: "2027-01-01" } as RecordItem;
  const current = (endsOn: string | null) => splitRecord([{ ...medicine, endsOn }], TODAY).medicines.length;
  expect([null, "2027-01-15", "2027-01-14", "2027-01-13"].map(current)).toEqual([1, 1, 1, 0]);
});

test("an age counts whole months only", () => {
  expect(monthsBetween("2026-01-14", TODAY)).toBe(12);
  expect(monthsBetween("2026-01-15", TODAY)).toBe(11);
  expect(monthsBetween("2027-01-14", TODAY)).toBe(0);
  // A shorter month has no 31st, so its last day counts.
  expect(monthsBetween("2026-08-31", "2027-02-27")).toBe(5);
  expect(monthsBetween("2026-08-31", "2027-02-28")).toBe(6);
});

test("a state rule wins over the country, and an unknown or old rule counts as unverified", async () => {
  const rules = await getRules();
  const answer = (region: "US-CA" | "US-AZ" | "US-NV" | "GB", key: string, on = TODAY) => {
    const found = rulesFor(rules, region, on).find((row) => row.key === key);
    return [found?.status, found?.rule?.value];
  };
  expect(answer("US-CA", "virtual_vcpr_allowed")).toEqual(["verified", true]);
  expect(answer("US-NV", "virtual_vcpr_allowed")).toEqual(["verified", false]);
  expect(answer("GB", "virtual_vcpr_allowed")).toEqual(["missing", undefined]);
  expect(answer("US-AZ", "rx_max_supply_days")).toEqual(["verified", 14]);
  expect(answer("US-CA", "rx_max_supply_days")).toEqual(["missing", undefined]);
  // California's validity rule starts on January 1, 2027.
  expect(answer("US-CA", "vcpr_validity", "2026-12-31")).toEqual(["missing", undefined]);
  expect(answer("US-CA", "vcpr_validity", "2027-01-01")).toEqual(["verified", { inPersonMonths: 12, videoMonths: 6 }]);
  // Checked on December 22, 2026: 90 days later it still counts, a day after that it does not.
  expect(answer("US-CA", "virtual_vcpr_allowed", "2027-03-22")[0]).toBe("verified");
  expect(answer("US-CA", "virtual_vcpr_allowed", "2027-03-23")[0]).toBe("stale");
});

test("a CSV file is read the way a spreadsheet reads it", () => {
  expect(parseCsv('a,b\r\n"1, ""x""",2\r\n\n3,')).toEqual([["a", "b"], ['1, "x"', "2"], [""], ["3", ""]]);
  expect(parseCsv('a;b\n"two\nlines";1,5')).toEqual([["a", "b"], ["two\nlines", "1,5"]]);
  expect(parseCsv('5" collar,b\n1,2')).toEqual([['5" collar', "b"], ["1", "2"]]);
  expect(parseCsv('a,b\n"never closed,2\n3,4')).toBeNull();
});

test("a file that is not usable CSV says why", async () => {
  expect(await readCsv(new Blob(["PK\x03\x04\0\0"]))).toEqual({ error: "notCsv" });
  expect(await readCsv(new Blob(["only,names\n"]))).toEqual({ error: "noRows" });
  expect(await readCsv(new Blob([]))).toEqual({ error: "noRows" });
  expect(await readCsv(new Blob([new Uint8Array(20 * 1024 * 1024 + 1)]))).toEqual({ error: "tooLarge" });
  // "José" as Excel on Windows saves it, and UTF-8 with the mark some programs put first.
  expect(await readCsv(new Blob([new Uint8Array([0x61, 0x0a, 0x4a, 0x6f, 0x73, 0xe9])]))).toEqual({ rows: [["a"], ["José"]] });
  expect(await readCsv(new Blob(["\uFEFFa\nJosé"]))).toEqual({ rows: [["a"], ["José"]] });
});

test("the sample file shows every result of the dry run", async () => {
  const rows = parseCsv(readFileSync("public/demo/patients-sample.csv", "utf8")) ?? [];
  const mapping = guessMapping(rows[0], "US");
  expect(mapping).toMatchObject({ ownerName: "0", ownerLastName: "1", bornOn: "8", dateOrder: "mdy", weightUnit: "lb" });
  expect(importMappingSchema.safeParse(mapping).success).toBe(true);

  const result = checkImport(rows, mapping, await getPatients(), TODAY);
  expect(result.ready.map(({ name }) => name)).toEqual(["Maple", "Toast", "Domino", "Sesame", "Pip"]);
  expect(result.ready[0]).toEqual({
    name: "Maple",
    species: "dog",
    breed: "Golden Retriever",
    sex: "female",
    neutered: true,
    bornOn: "2021-04-12",
    weightKg: 28.35,
    microchip: "999000000200015",
    owner: { fullName: "Nora Whitman", email: "nora.whitman@example.com", phone: "+14155550171" },
  });
  expect(result.skipped).toEqual([{ row: 6, name: "Pepper" }]);
  expect(result.problems).toEqual([
    { row: 7, field: "phone", value: "555-0174" },
    { row: 8, field: "species", value: "" },
    { row: 9, field: "bornOn", value: "06/01/2029" },
    { row: 10, field: "microchip", value: "9.99E+14" },
  ]);
});

const HEADER = ["Owner", "Email", "Phone", "Pet", "Species", "Sex", "Weight kg"];
const check = (rows: string[][], known: KnownPatient[] = []) =>
  checkImport([HEADER, ...rows], guessMapping(HEADER, "US"), known, TODAY);

test("a row is refused for every reason at once, and blank rows only count for the row number", () => {
  const { problems, ready } = check([["", "", "", ""], ["", "nope", "", "x".repeat(41), "horse", "?", "0"], ["Al", "", "", "Rex", "K-9"]]);
  expect(ready).toEqual([]);
  expect(problems.map(({ row, field }) => `${row} ${field}`)).toEqual([
    "3 ownerName",
    "3 email",
    "3 petName",
    "3 species",
    "3 sex",
    "3 weight",
    "4 contact",
  ]);
});

test("a pet is added once, however often it is listed", () => {
  const rex = ["Al", "Al@example.com", "", "Rex", "dog"];
  expect(check([rex, rex, ["Al", "al@example.com", "", "REX", "dog"], ["Al", "al@example.com", "", "Bo", "dog"]])).toMatchObject({
    ready: [{ name: "Rex" }, { name: "Bo" }],
    skipped: [{ row: 3 }, { row: 4 }],
  });
  const known = { name: "Rex", microchip: null, owner: { email: "al@example.com", phone: null } };
  expect(check([rex], [known]).skipped).toHaveLength(1);
});

test("pets with the same name and owner are different pets when their microchips differ", () => {
  const header = [...HEADER, "Microchip"];
  const puppies = (...chips: string[]) => {
    const rows = chips.map((chip) => ["Al", "al@example.com", "", "Puppy", "dog", "", "", chip]);
    const { ready, skipped } = checkImport([header, ...rows], guessMapping(header, "US"), [], TODAY);
    return [ready.length, skipped.map(({ row }) => row)];
  };
  expect(puppies("999000000300001", "999000000300002", "999000000300001")).toEqual([2, [4]]);
  // Without a microchip on both sides there is no telling them apart.
  expect(puppies("999000000300001", "")).toEqual([1, [3]]);
  expect(puppies("", "999000000300001")).toEqual([1, [3]]);
});

test("sex codes also say whether the pet is neutered, when they can", () => {
  const read = (code: string) => {
    const [pet] = check([["Al", "al@example.com", "", "Rex", "dog", code]]).ready;
    return [pet.sex, pet.neutered];
  };
  expect(["M", "MN", "Male (intact)", "fs", "Spayed female", ""].map(read)).toEqual([
    ["male", null],
    ["male", true],
    ["male", false],
    ["female", true],
    ["female", true],
    ["unknown", null],
  ]);
});

test("a birth date follows the chosen order and must be possible", () => {
  expect(toBirthDate("03/04/2020", "mdy", TODAY)).toBe("2020-03-04");
  expect(toBirthDate("03/04/2020", "dmy", TODAY)).toBe("2020-04-03");
  expect(toBirthDate("2020-04-03", "mdy", TODAY)).toBe("2020-04-03");
  expect(toBirthDate("4/3/19 0:00", "mdy", TODAY)).toBe("2019-04-03");
  expect(toBirthDate("4/3/98", "mdy", TODAY)).toBe("1998-04-03");
  expect(toBirthDate("01/14/2027", "mdy", TODAY)).toBe("2027-01-14");
  for (const wrong of ["01/15/2027", "02/31/2020", "13/01/2020", "01/01/1986", "2020", "yesterday", "1/2/3/4"]) {
    expect(toBirthDate(wrong, "mdy", TODAY)).toBeNull();
  }
});

test("columns must cover the owner, a contact, the pet and the species, each from its own column", () => {
  const empty = guessMapping(["Notes"], "GB");
  const issues = (mapping: typeof empty) =>
    (importMappingSchema.safeParse(mapping).error?.issues ?? []).map(({ path, message }) => `${path.join()} ${message}`);
  expect(empty).toMatchObject({ dateOrder: "dmy", weightUnit: "kg" });
  expect(issues(empty)).toEqual(["ownerName column", "petName column", "species column", "email contactColumn"]);
  expect(issues({ ...empty, ownerName: "0", ownerLastName: "0", phone: "1", petName: "2", species: "3" })).toEqual([
    "ownerLastName sameColumn",
  ]);
  for (const key of ["column", "contactColumn", "sameColumn"]) expect(messages.setup.errors).toHaveProperty(key);
});
