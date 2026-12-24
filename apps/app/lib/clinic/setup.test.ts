import { expect, test } from "vitest";
import messages from "@/messages/en-US.json";
import { getClinic } from "./data";
import { dateInZone } from "./dates";
import { isUsableImage } from "./image-file";
import { licenseStatus } from "./license";
import { fromCents, toCents } from "./money";
import { formatPhone, toE164 } from "./phone";
import { LICENSE_REGIONS, subdivisionsOf } from "./regions";
import { completedSteps, doneSteps, missingRequiredSteps, nextStep } from "./setup";
import {
  clinicProfileSchema,
  dayHoursSchema,
  erPartnerSchema,
  locationsSchema,
  paymentsSchema,
  servicesSchema,
  staffInviteSchema,
  templateSchema,
} from "./setup-schemas";
import { fillTemplate, hasOnlyKnownFields } from "./template";

test("amounts are read as whole cents and never rounded", () => {
  expect(["65", "65.5", "65.05", " 1,065.50 ", "0", "19.99"].map(toCents)).toEqual([6500, 6550, 6505, 106550, 0, 1999]);
  expect(["", "-5", "65.005", "6 5", "1,06", "$65", "abc", "."].map(toCents)).toEqual(Array(8).fill(null));
  expect([6500, 6505, 0, 7].map(fromCents)).toEqual(["65.00", "65.05", "0.00", "0.07"]);
});

test("phone numbers are kept in E.164 form", () => {
  expect(["(415) 555-0132", "1 415 555 0132", "+1 415.555.0132", "+44 20 7946 0018"].map(toE164)).toEqual([
    "+14155550132",
    "+14155550132",
    "+14155550132",
    "+442079460018",
  ]);
  expect(["", "555-0132", "020 7946 0018", "+0123456789", "call us"].map(toE164)).toEqual(Array(5).fill(null));
  // One digit short, one too many, and an area code that cannot exist.
  expect(["+1 415 555 013", "+1 415 555 01322", "+1 015 555 0132"].map(toE164)).toEqual(Array(3).fill(null));
  expect(toE164(formatPhone("+14155550132"))).toBe("+14155550132");
});

test("a license is good through its last day and warns for 30 days", () => {
  expect(licenseStatus("2027-01-13", "2027-01-14")).toBe("expired");
  expect(licenseStatus("2027-01-14", "2027-01-14")).toBe("expiring");
  expect(licenseStatus("2027-02-13", "2027-01-14")).toBe("expiring");
  expect(licenseStatus("2027-02-14", "2027-01-14")).toBe("valid");
});

test("a date is the clinic's date, not the UTC one", () => {
  expect(dateInZone("2027-01-14T05:00:00Z", "America/Los_Angeles")).toBe("2027-01-13");
});

test("an image is recognised by its content, not its type", async () => {
  const file = (...bytes: number[]) => new Blob([new Uint8Array(bytes)], { type: "image/png" });
  expect(await isUsableImage(file(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe(true);
  expect(await isUsableImage(file(0xff, 0xd8, 0xff, 0xe0))).toBe(true);
  expect(await isUsableImage(new Blob(["RIFF\x10\x00\x00\x00WEBPVP8 "]))).toBe(true);
  expect(await isUsableImage(new Blob(["<svg onload=alert(1)>"], { type: "image/png" }))).toBe(false);
});

test("a template takes only fields we can fill in", () => {
  expect(hasOnlyKnownFields("Hi {{owner_name}}, {{pet_name}} is due")).toBe(true);
  for (const wrong of ["{{owner}}", "{{ pet_name }}", "{{pet_name", "pet_name}}"]) {
    expect(hasOnlyKnownFields(wrong)).toBe(false);
  }
  const values = { owner_name: "Grace", pet_name: "$& Pepper", clinic_name: "", visit_time: "", link: "" };
  expect(fillTemplate("Hi {{owner_name}}, {{pet_name}} {{nope}}", values)).toBe("Hi Grace, $& Pepper {{nope}}");
});

test("every region has a name", () => {
  expect(LICENSE_REGIONS.filter((code) => !(code in messages.regions))).toEqual([]);
  expect(subdivisionsOf("US")).toHaveLength(51);
  expect(subdivisionsOf("CA")).toHaveLength(13);
  expect(subdivisionsOf("GB")).toEqual([]);
});

const profile = {
  name: "Harbor Lane",
  slug: "harbor-lane",
  country: "US",
  subdivision: "US-CA",
  timezone: "America/Los_Angeles",
  phone: "415 555 0132",
  email: "Hello@HarborLane.example",
};

test("a clinic needs a state only where the rules differ by state", () => {
  expect(clinicProfileSchema.parse(profile)).toMatchObject({ phone: "+14155550132", email: "hello@harborlane.example" });
  expect(clinicProfileSchema.safeParse({ ...profile, subdivision: "CA-ON" }).success).toBe(false);
  expect(clinicProfileSchema.safeParse({ ...profile, country: "GB", subdivision: "" }).success).toBe(true);
  for (const slug of ["ab", "Harbor", "harbor--lane", "-harbor", "harbor lane", "a".repeat(51)]) {
    expect(clinicProfileSchema.safeParse({ ...profile, slug }).success).toBe(false);
  }
});

test("a day closes after it opens, unless it is closed", () => {
  expect(dayHoursSchema.safeParse({ isOpen: true, from: "09:00", to: "17:00" }).success).toBe(true);
  expect(dayHoursSchema.safeParse({ isOpen: true, from: "17:00", to: "09:00" }).success).toBe(false);
  expect(dayHoursSchema.safeParse({ isOpen: true, from: "", to: "17:00" }).success).toBe(false);
  expect(dayHoursSchema.safeParse({ isOpen: false, from: "", to: "" }).success).toBe(true);
});

test("a deposit is never more than the price", () => {
  const service = {
    id: "40000000-0000-4000-8000-000000000001",
    name: "Exam",
    mode: "video",
    durationMin: "20",
    priceCents: "65",
    depositCents: "65.00",
    bufferMin: "0",
  };
  expect(servicesSchema.parse({ services: [service] }).services[0]).toMatchObject({ priceCents: 6500, durationMin: 20 });
  expect(servicesSchema.safeParse({ services: [{ ...service, depositCents: "65.01" }] }).success).toBe(false);
});

test("every problem in an empty form has a message, and all show at once", () => {
  const empty = { name: "", address: "", phone: "", number: "", region: "", expiresOn: "", url: "" };
  const day = { isOpen: true, from: "", to: "" };
  const forms = [
    [clinicProfileSchema, { ...empty, slug: "", country: "US", subdivision: "", timezone: "", email: "" }, 6],
    [locationsSchema, { locations: [{ ...empty, id: crypto.randomUUID(), hours: Array(7).fill(day) }] }, 10],
    [
      servicesSchema,
      { services: [{ id: crypto.randomUUID(), name: "", mode: "video", durationMin: "", priceCents: "", depositCents: "", bufferMin: "" }] },
      5,
    ],
    [paymentsSchema, { collect: "at_booking", cancellationCutoffHours: "", lateCancelRefund: "none", paymentPlanLinks: [empty] }, 3],
    [erPartnerSchema, empty, 3],
    [staffInviteSchema, { email: "", role: "vet", licenses: [empty] }, 4],
    [templateSchema, { subject: "", body: "" }, 2],
  ] as const;
  for (const [schema, values, count] of forms) {
    const issues = schema.safeParse(values).error?.issues ?? [];
    expect(new Set(issues.map((issue) => issue.path.join("."))).size).toBe(count);
    expect(issues.filter((issue) => !(issue.message in messages.setup.errors))).toEqual([]);
  }
});

test("a person has one license per region", () => {
  const license = (region: string) => ({ region, number: "DEMO-1", expiresOn: "2030-01-01" });
  const invite = (...regions: string[]) =>
    staffInviteSchema.safeParse({ email: "a@b.example", role: "vet", licenses: regions.map(license) });
  expect(invite("US-CA", "US-NV").success).toBe(true);
  expect(invite("US-CA", "US-NV", "US-CA").error?.issues).toMatchObject([
    { path: ["licenses", 2, "region"], message: "sameRegion" },
  ]);
});

test("the clinic profile step needs a full profile, not only a name", async () => {
  const clinic = await getClinic();
  expect(completedSteps(clinic, [], [], [])).toContain("clinic-profile");
  expect(completedSteps({ ...clinic, subdivision: "" }, [], [], [])).not.toContain("clinic-profile");
  expect(completedSteps({ ...clinic, timezone: "" }, [], [], [])).not.toContain("clinic-profile");
});

test("saving the payment settings does not finish payments before Stripe is connected", async () => {
  const clinic = await getClinic();
  const saved = completedSteps({ ...clinic, settings: { ...clinic.settings, stripeStatus: "pending" } }, [], [], []);
  expect(doneSteps(saved, ["payments", "er-partner"])).toEqual(["clinic-profile", "locations", "er-partner"]);
  expect(doneSteps(completedSteps(clinic, [], [], []), [])).toContain("payments");
});

test("publishing waits for the required steps only", () => {
  expect(missingRequiredSteps(["clinic-profile", "locations", "services", "payments"])).toEqual(["er-partner", "rules"]);
  expect(missingRequiredSteps(["clinic-profile", "locations", "services", "payments", "er-partner", "rules"])).toEqual([]);
});

test("the setup ends with publishing the page, which Starter does not have", () => {
  const required = ["clinic-profile", "locations", "services", "payments", "er-partner", "rules"] as const;
  expect(nextStep(required.slice(0, 4), "starter")).toBe("er-partner");
  expect(nextStep(required, "starter")).toBeUndefined();
  expect(nextStep(required, "growth")).toBe("publish");
  expect(nextStep([...required, "publish"], "growth")).toBeUndefined();
});
