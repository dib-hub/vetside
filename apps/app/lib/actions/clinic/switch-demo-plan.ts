"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { can } from "@/lib/auth/roles";
import { DEMO_PLAN_COOKIE, getStaff } from "@/lib/auth/session";
import { DEMO_PLANS } from "@/lib/clinic/subscription";

/** Puts the demo clinic on another plan. Stripe decides this once the backend exists. */
export async function switchDemoPlan(input: unknown): Promise<void> {
  const state = z.enum(DEMO_PLANS).parse(input);
  if (!can(await getStaff(), "billing.manage")) throw new Error("Only a clinic admin can change the plan");
  (await cookies()).set(DEMO_PLAN_COOKIE, state, { httpOnly: true, sameSite: "lax", path: "/" });
}
