"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { ROLES } from "@/lib/auth/roles";
import { DEMO_STAFF_COOKIE } from "@/lib/auth/area";
import { requireStep } from "@/lib/auth/session";
import { getStaffMembers } from "@/lib/clinic/data";

/** Signs the viewer in as the first demo person with this role. */
export async function switchDemoRole(input: unknown): Promise<void> {
  const role = z.enum(ROLES).parse(input);
  await requireStep("signed_in");
  const member = (await getStaffMembers()).find((staff) => staff.role === role);
  if (!member) throw new Error(`No demo staff member has the role ${role}`);
  (await cookies()).set(DEMO_STAFF_COOKIE, member.id, { httpOnly: true, sameSite: "lax", path: "/" });
}
