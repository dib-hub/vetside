import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { getStaffMembers } from "@/lib/clinic/data";

// shortcut: these cookies can be edited by anyone, replace with the real session before any real data is shown.
export const DEMO_STAFF_COOKIE = "demo_staff";
export const DEMO_STEP_COOKIE = "demo_step";

/** Where a person is in signing in, and the screen each step belongs to. */
export const STEP_PATH = {
  set_up: "/sign-in/two-step",
  code: "/sign-in/code",
  locked: "/sign-in/code",
  signed_in: "/clinic",
} as const;
export type SignInStep = keyof typeof STEP_PATH;

const getSession = cache(async () => {
  const store = await cookies();
  const staff = (await getStaffMembers()).find(({ id }) => id === store.get(DEMO_STAFF_COOKIE)?.value);
  const step = z.enum(["set_up", "code", "locked", "signed_in"]).safeParse(store.get(DEMO_STEP_COOKIE)?.value);
  return staff && step.success ? { staff, step: step.data } : null;
});

/** Returns the session when it is at one of these steps. Anyone else is sent to the screen for their own step. */
export async function requireStep(...steps: SignInStep[]) {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  if (!steps.includes(session.step)) redirect(STEP_PATH[session.step]);
  return session;
}

export async function getStaff() {
  return (await requireStep("signed_in")).staff;
}
