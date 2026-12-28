import type { Patient } from "./data";

export type PatientSummary = Pick<Patient, "id" | "name" | "species" | "breed" | "microchip" | "deceasedOn"> & {
  owner: Pick<Patient["owner"], "fullName" | "phone" | "timezone">;
};

/** What a list needs, so contact details and consents are not sent with it. */
export function toSummary({ id, name, species, breed, microchip, deceasedOn, owner }: Patient): PatientSummary {
  const { fullName, phone, timezone } = owner;
  return { id, name, species, breed, microchip, deceasedOn, owner: { fullName, phone, timezone } };
}

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Finds patients by pet, owner, phone or microchip. Pets whose own name starts with the search come first. */
export function searchPatients<T extends PatientSummary>(patients: T[], query: string): T[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return patients;

  // Numbers are typed with spaces, dashes, brackets, or the 0 that some countries put before a local number.
  const digits = /^[\d\s().+-]*\d[\d\s().+-]*$/.test(query) ? query.replace(/\D/g, "") : "";
  if (digits) {
    const localDigits = digits.replace(/^0+/, "");
    return patients.filter(
      ({ owner, microchip }) => (localDigits && owner.phone.includes(localDigits)) || microchip?.includes(digits),
    );
  }

  const startsWithQuery = (patient: T) => plain(patient.name).startsWith(words[0]);
  return patients
    .filter(({ name, owner }) => words.every((word) => plain(`${name} ${owner.fullName}`).includes(word)))
    .sort((a, b) => Number(startsWithQuery(b)) - Number(startsWithQuery(a)));
}
