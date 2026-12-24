import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { z } from "zod";
import { getStaffMembers, type StaffMember } from "@/lib/clinic/data";
import { ROLES } from "./roles";

export const DEMO_ROLE_COOKIE = "demo_role";

// shortcut: the role is a cookie anyone can change, replace with the real session before any real data is shown.
export const getStaff = cache(async (): Promise<StaffMember> => {
  const cookie = (await cookies()).get(DEMO_ROLE_COOKIE)?.value;
  const role = z.enum(ROLES).catch("clinic_admin").parse(cookie);
  const member = (await getStaffMembers()).find((staff) => staff.role === role);
  if (!member) throw new Error(`No demo staff member has the role ${role}`);
  return member;
});
