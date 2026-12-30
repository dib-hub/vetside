import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { DEMO_STAFF_COOKIE, homePath, signInPath } from "@/lib/auth/area";
import { getClinic, getDemoSubscriptions, getStaffMembers } from "@/lib/clinic/data";
import { dateInZone } from "@/lib/clinic/dates";
import { DEMO_PLANS, isReadOnlyOn } from "@/lib/clinic/subscription";

// shortcut: these cookies can be edited by anyone, replace with the real session before any real data is shown.
export const DEMO_STEP_COOKIE = "demo_step";
export const DEMO_PLAN_COOKIE = "demo_plan";

/** Where a person is in signing in, and the screen each step belongs to. */
export const STEP_PATH = {
  set_up: "/sign-in/two-step",
  code: "/sign-in/code",
  locked: "/sign-in/code",
  signed_in: "/clinic",
} as const;
export type SignInStep = keyof typeof STEP_PATH;

const getSession = cache(async () => {
  await io(); // Keeps the console out of prefetches, which would outlive signing out in another tab.
  const store = await cookies();
  const staff = (await getStaffMembers()).find(({ id }) => id === store.get(DEMO_STAFF_COOKIE)?.value);
  const step = z.enum(["set_up", "code", "locked", "signed_in"]).safeParse(store.get(DEMO_STEP_COOKIE)?.value);
  return staff && step.success ? { staff, step: step.data } : null;
});

/** Returns the session when it is at one of these steps. Anyone else is sent to the screen for their own step. */
export async function requireStep(...steps: SignInStep[]) {
  const session = await getSession();
  if (!session) {
    // An owner or platform admin has their own area. "/clinic" would come straight back here.
    const home = await homePath();
    redirect(home && home !== STEP_PATH.signed_in ? home : await signInPath());
  }
  if (!steps.includes(session.step)) redirect(STEP_PATH[session.step]);
  return session;
}

export async function getDemoPlan() {
  const chosen = z.enum(DEMO_PLANS).safeParse((await cookies()).get(DEMO_PLAN_COOKIE)?.value);
  return chosen.success ? chosen.data : DEMO_PLANS[0];
}

/** The plan of the clinic of the signed-in person. */
export const getSubscription = cache(async () => (await getDemoSubscriptions())[await getDemoPlan()]);

export async function getStaff() {
  const [{ staff }, subscription, clinic] = await Promise.all([requireStep("signed_in"), getSubscription(), getClinic()]);
  return {
    ...staff,
    isReadOnly: isReadOnlyOn(subscription, dateInZone(clinic.now, clinic.timezone)),
    plan: subscription.plan,
  };
}
