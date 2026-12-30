"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { codeSchema, emailSchema, fullNameSchema } from "@/lib/auth/schemas";
import { DEMO_AREA_COOKIE, DEMO_DATA_COOKIE, DEMO_STAFF_COOKIE, needsOwnerCode } from "@/lib/auth/area";
import { isInside } from "@/lib/auth/next-path";
import { DEMO_STEP_COOKIE, requireStep, type SignInStep, STEP_PATH } from "@/lib/auth/session";
import { getInvite, getStaffMembers, getTwoStepSetup } from "@/lib/clinic/data";
import { openOwnerStore } from "@/lib/owner/sample";
import { HOUSEHOLD_INVITE, INVITED_SITTER, SAMPLE_PEOPLE } from "@/lib/sample-people";

// shortcut: sends no email, checks one fixed code and saves nothing, replace each body when the sign-in service exists.

/** The page somebody asked for before signing in. It has to survive the code step. */
const NEXT_COOKIE = "demo_next";
const options = { httpOnly: true, sameSite: "lax", path: "/" } as const;

/** One person at a time: signing in ends whatever session this browser had. */
async function endSession() {
  const store = await cookies();
  for (const name of [DEMO_STAFF_COOKIE, DEMO_STEP_COOKIE, DEMO_DATA_COOKIE, DEMO_AREA_COOKIE]) store.delete(name);
  return store;
}

/** The page that was asked for, or the front page of the area. */
async function goHome(home: string): Promise<never> {
  const store = await cookies();
  const next = store.get(NEXT_COOKIE)?.value ?? "";
  store.delete(NEXT_COOKIE);
  redirect(isInside(next, home) ? next : home, "replace");
}

async function goToStep(staffId: string, step: SignInStep): Promise<never> {
  const store = await endSession();
  store.set(DEMO_STAFF_COOKIE, staffId, options);
  store.set(DEMO_STEP_COOKIE, step, options);
  if (step === "signed_in") return goHome(STEP_PATH.signed_in);
  redirect(STEP_PATH[step], "replace");
}

/** Signs in an owner, sitter or platform admin. */
async function goToArea(data: string, area: "owner" | "admin"): Promise<never> {
  const store = await endSession();
  store.set(DEMO_DATA_COOKIE, data, options);
  store.set(DEMO_AREA_COOKIE, area, options);
  if (area === "owner" && (await openOwnerStore()).settings.two_factor) {
    store.set(DEMO_AREA_COOKIE, "owner_code", options);
    redirect(STEP_PATH.code, "replace");
  }
  return goHome(area === "admin" ? "/admin" : "/app");
}

/** Says the same thing whether or not the account exists, so nobody can use it to find out who works here. */
export async function requestSignInLink(email: unknown) {
  if (!emailSchema.safeParse(email).success) return { ok: false, error: "auth.errors.email" } as const;
  return { ok: true } as const;
}

/** Stands in for clicking the link in the email. An address nobody uses yet starts a pet owner account. */
export async function openDemoLink(email: unknown, next: unknown) {
  if (typeof next === "string") (await cookies()).set(NEXT_COOKIE, next, options);
  const address = emailSchema.safeParse(email).data;
  const staff = (await getStaffMembers()).find((member) => member.email === address);
  if (staff) return goToStep(staff.id, staff.twoStepSetUp ? "code" : "set_up");
  if (!address) return { ok: false, error: "auth.errors.email" } as const;
  const person = SAMPLE_PEOPLE.find((p) => p.email === address);
  return goToArea(person?.data ?? `new~${address}`, person?.area ?? "owner");
}

export async function verifyCode(input: unknown) {
  const isOwner = await needsOwnerCode();
  const session = isOwner ? null : await requireStep("set_up", "code", "locked");
  const code = codeSchema.safeParse(input);
  if (!code.success) return { ok: false, error: "auth.errors.codeFormat" } as const;
  if (code.data !== (await getTwoStepSetup()).demoCode) return { ok: false, error: "auth.errors.codeWrong" } as const;
  if (session) return goToStep(session.staff.id, "signed_in");
  (await cookies()).set(DEMO_AREA_COOKIE, "owner", options);
  return goHome("/app");
}

export async function acceptInvite(token: unknown, fullName: unknown) {
  if (!fullNameSchema.safeParse(fullName).success) return { ok: false, error: "auth.errors.fullName" } as const;
  if (token === HOUSEHOLD_INVITE) return goToArea(INVITED_SITTER.data, INVITED_SITTER.area);
  const invite = await getInvite(z.string().parse(token));
  if (invite?.status !== "open") return { ok: false, error: "auth.errors.inviteClosed" } as const;
  return goToStep(invite.staff.id, "set_up");
}

export async function lockConsole() {
  const { staff } = await requireStep("signed_in");
  await goToStep(staff.id, "locked");
}

/** Call it through components/shared/auth/leave.ts, which also clears the pages the browser kept. */
export async function signOut() {
  (await endSession()).delete(NEXT_COOKIE);
}
