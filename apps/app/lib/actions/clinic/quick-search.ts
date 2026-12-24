"use server";

import { z } from "zod";
import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import { getPatients } from "@/lib/clinic/data";
import { searchPatients, toSummary } from "@/lib/clinic/patient-search";

const MOST_SHOWN = 8;

export async function findPatients(input: unknown) {
  const query = z.string().trim().min(1).max(100).safeParse(input);
  const staff = await getStaff();
  if (!query.success || !can(staff.role, "patients.view")) return { ok: false, error: "failed" } as const;
  const found = searchPatients(await getPatients(), query.data);
  return { ok: true, data: { total: found.length, patients: found.slice(0, MOST_SHOWN).map(toSummary) } } as const;
}
