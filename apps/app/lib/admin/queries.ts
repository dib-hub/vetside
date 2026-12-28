import "server-only";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { dayKey } from "@repo/core/owner/logic";
import type { Rule } from "@repo/core/rules/keys";
import { isOpen, moveRuns } from "./logic";
import { requireArea } from "@/lib/auth/area";
import { openAdminStore as openStore } from "./sample";
import type { Admin, AdminClinic, BreakGlass, Overview, RedFlagList, SystemHealth, Template } from "./types";

// Everything the admin pages read. To connect the database, replace each body with a query of the same shape.

/** Every read starts here, so nothing of admin is shown to anyone else. */
async function openAdminStore() {
  await requireArea("admin");
  return openStore();
}

/** Every admin page calls this first. Anyone without the role gets "page not found". */
export async function getAdmin(): Promise<Admin> {
  const { admin } = await openAdminStore();
  if (!admin) notFound();
  return { ...admin, now: Date.now() };
}

/** Page titles check the role too: the browser tab would otherwise give the page away. */
export async function adminTitle(page: "overview" | "clinics" | "rules" | "flags" | "templates" | "system" | "glass"): Promise<Metadata> {
  await getAdmin();
  return { title: (await getTranslations(`admin.${page}`))("title") };
}

/** Today's date where the admin is, as YYYY-MM-DD. */
export const today = (admin: Pick<Admin, "timezone">) => dayKey(new Date().toISOString(), admin.timezone);

export const getClinics = async (): Promise<AdminClinic[]> => (await openAdminStore()).clinics.toSorted((a, b) => a.name.localeCompare(b.name));
export const getClinic = async (id: string) => (await getClinics()).find((c) => c.id === id) ?? null;

export async function getOverview(): Promise<Overview> {
  const s = await openAdminStore();
  return { ...s.overview, active_clinics: s.clinics.filter((c) => c.status === "active").length, usage: s.usage };
}

export const getRules = async (): Promise<Rule[]> => (await openAdminStore()).rules;
export const getRedFlagLists = async (): Promise<RedFlagList[]> => (await openAdminStore()).redFlags;
export const getTemplates = async (): Promise<Template[]> => (await openAdminStore()).templates;
export const getBreakGlass = async (): Promise<BreakGlass[]> => (await openAdminStore()).breakGlass;

export async function getSystem(): Promise<SystemHealth> {
  const { cron, webhooks, ai, usage, seeded_at } = await openAdminStore();
  // No job really runs yet, so the sample runs keep the age they started with.
  return { cron: moveRuns(cron, Date.now() - seeded_at), webhooks, ai, usage };
}

/** The admin, and their open break-glass access for the banner. */
export async function getOpenSession() {
  const admin = await getAdmin();
  return { admin, session: (await getBreakGlass()).find((b) => b.admin_email === admin.email && isOpen(b, admin.now)) ?? null };
}
