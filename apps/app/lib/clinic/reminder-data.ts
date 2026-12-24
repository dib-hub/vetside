import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import {
  getClinic,
  getPatientRecord,
  getPatients,
  getProtocols,
  getReminders,
  getServices,
  getStaffMembers,
  getTemplates,
  getVisits,
} from "./data";
import { reminderPets } from "./reminders";

/** What every reminder screen needs, for the person who is signed in. */
export async function getReminderData() {
  const [viewer, clinic, protocols, reminders, patients, visits, services, staff, templates] = await Promise.all([
    getStaff(),
    getClinic(),
    getProtocols(),
    getReminders(),
    getPatients(),
    getVisits(),
    getServices(),
    getStaffMembers(),
    getTemplates(),
  ]);
  const records = (await Promise.all(patients.map(({ id }) => getPatientRecord(id)))).flat();
  return {
    protocols,
    reminders,
    pets: reminderPets(patients, records, visits, clinic.timezone),
    services: services.map(({ id, name }) => ({ id, name })),
    people: staff.map(({ id, fullName }) => ({ id, name: fullName })),
    templates: templates.filter(({ kind }) => kind === "reminder"),
    clinic: { name: clinic.name, now: clinic.now, timeZone: clinic.timezone },
    viewer: { id: viewer.id, canDraft: can(viewer, "reminders.draft"), canApprove: can(viewer, "reminders.approve") },
  };
}
export type ReminderData = Awaited<ReturnType<typeof getReminderData>>;
