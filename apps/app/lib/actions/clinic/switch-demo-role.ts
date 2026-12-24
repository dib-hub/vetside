"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { ROLES } from "@/lib/auth/roles";
import { DEMO_ROLE_COOKIE } from "@/lib/auth/session";

export async function switchDemoRole(input: unknown): Promise<void> {
  const role = z.enum(ROLES).parse(input);
  (await cookies()).set(DEMO_ROLE_COOKIE, role, { httpOnly: true, sameSite: "lax", path: "/" });
}
