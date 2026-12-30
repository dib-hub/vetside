import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import {
  getClinic,
  getPatientRecord,
  getPatients,
  getProtocols,
  getRecords,
  getReminders,
  getServices,
  getStaffMembers,
  getTemplates,
  getVisits,
} from "./data";
import { reminderPets } from "./reminders";

/** What every reminder screen needs, for the person who is signed in. With a patient, only that one is read. */
export async function getReminderData(patientId?: string) {
  const [viewer, clinic, protocols, reminders, allPatients, records, visits, services, staff, templates] = await Promise.all([
    getStaff(),
    getClinic(),
    getProtocols(),
    getReminders(),
    getPatients(),
    patientId ? getPatientRecord(patientId) : getRecords(),
    getVisits({ statuses: ["completed"], patientIds: patientId ? [patientId] : undefined }),
    getServices(),
    getStaffMembers(),
    getTemplates(),
  ]);
  const patients = patientId ? allPatients.filter(({ id }) => id === patientId) : allPatients;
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
