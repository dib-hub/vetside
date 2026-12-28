import "server-only";
import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { PATH_HEADER } from "./next-path";

// shortcut: cookies anyone can edit decide who is signed in, read the Supabase session and role here once sign-in exists

export const DEMO_STAFF_COOKIE = "demo_staff";
/** Which sample data an owner or a platform admin sees. */
export const DEMO_DATA_COOKIE = "demo";
/** Set by signing in. A /demo link leaves it out, and that opens both the owner app and admin. */
export const DEMO_AREA_COOKIE = "demo_area";

type Area = "staff" | "owner" | "owner_code" | "admin" | "both";

async function getArea(): Promise<Area | null> {
  const store = await cookies();
  if (store.get(DEMO_DATA_COOKIE)) {
    const area = store.get(DEMO_AREA_COOKIE)?.value;
    return area === "owner" || area === "owner_code" || area === "admin" ? area : "both";
  }
  return store.get(DEMO_STAFF_COOKIE) ? "staff" : null;
}

const HOME: Record<Area, string> = { staff: "/clinic", owner: "/app", owner_code: "/sign-in/code", admin: "/admin", both: "/app" };

/** Where this person belongs, or null when nobody is signed in. */
export async function homePath() {
  const area = await getArea();
  return area && HOME[area];
}

/** Tells two people apart in the browser without saying who they are. */
export async function sessionMark() {
  const store = await cookies();
  const values = [DEMO_DATA_COOKIE, DEMO_AREA_COOKIE, DEMO_STAFF_COOKIE].map((name) => store.get(name)?.value ?? "");
  return createHash("sha256").update(values.join("|")).digest("hex").slice(0, 16);
}

/** The sign-in screen, which leads back to the page that was asked for. */
export async function signInPath() {
  const path = (await headers()).get(PATH_HEADER);
  return path ? `/sign-in?next=${encodeURIComponent(path)}` : "/sign-in";
}

/** An owner with an authenticator app has opened the link but not typed the code yet. */
export const needsOwnerCode = async () => (await getArea()) === "owner_code";

export async function mayUse(wanted: "owner" | "admin") {
  const area = await getArea();
  return area === wanted || area === "both";
}

/** Sends everyone else to their own area. Admin does not even say that it exists. */
export async function requireArea(wanted: "owner" | "admin") {
  if (await mayUse(wanted)) return;
  const home = await homePath();
  if (home && wanted === "admin") notFound();
  redirect(home ?? (await signInPath()));
}
