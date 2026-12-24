"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { codeSchema, emailSchema, fullNameSchema } from "@/lib/auth/schemas";
import { DEMO_STAFF_COOKIE, DEMO_STEP_COOKIE, requireStep, type SignInStep, STEP_PATH } from "@/lib/auth/session";
import { getInvite, getStaffMembers, getTwoStepSetup } from "@/lib/clinic/data";

// shortcut: sends no email, checks one fixed code and saves nothing, replace each body when the sign-in service exists.

async function goToStep(staffId: string, step: SignInStep): Promise<never> {
  const store = await cookies();
  const options = { httpOnly: true, sameSite: "lax", path: "/" } as const;
  store.set(DEMO_STAFF_COOKIE, staffId, options);
  store.set(DEMO_STEP_COOKIE, step, options);
  redirect(STEP_PATH[step], "replace");
}

/** Says the same thing whether or not the account exists, so nobody can use it to find out who works here. */
export async function requestSignInLink(email: unknown) {
  if (!emailSchema.safeParse(email).success) return { ok: false, error: "auth.errors.email" } as const;
  return { ok: true } as const;
}

/** Stands in for clicking the link in the email. */
export async function openDemoLink(email: unknown) {
  const address = emailSchema.safeParse(email).data;
  const staff = (await getStaffMembers()).find((member) => member.email === address);
  if (!staff) return { ok: false, error: "auth.errors.noDemoAccount" } as const;
  return goToStep(staff.id, staff.twoStepSetUp ? "code" : "set_up");
}

export async function verifyCode(input: unknown) {
  const { staff } = await requireStep("set_up", "code", "locked");
  const code = codeSchema.safeParse(input);
  if (!code.success) return { ok: false, error: "auth.errors.codeFormat" } as const;
  if (code.data !== (await getTwoStepSetup()).demoCode) return { ok: false, error: "auth.errors.codeWrong" } as const;
  return goToStep(staff.id, "signed_in");
}

export async function acceptInvite(token: unknown, fullName: unknown) {
  if (!fullNameSchema.safeParse(fullName).success) return { ok: false, error: "auth.errors.fullName" } as const;
  const invite = await getInvite(z.string().parse(token));
  if (invite?.status !== "open") return { ok: false, error: "auth.errors.inviteClosed" } as const;
  return goToStep(invite.staff.id, "set_up");
}

export async function lockConsole() {
  const { staff } = await requireStep("signed_in");
  await goToStep(staff.id, "locked");
}

export async function signOut() {
  const store = await cookies();
  store.delete(DEMO_STAFF_COOKIE);
  store.delete(DEMO_STEP_COOKIE);
  redirect("/sign-in", "replace");
}
