import "server-only";
import { mayUse } from "@/lib/auth/area";
import { openAdminStore, type AdminStore } from "@/lib/admin/sample";
import { openOwnerStore, type OwnerStore } from "@/lib/owner/sample";

// shortcut: the caller comes from the sample data, read the Supabase user here once sign-in exists

/** The caller as a primary owner or co-owner, also while their account is closed. Sitters may only read care cards, so they get null. */
export async function currentAccount(): Promise<OwnerStore | null> {
  if (!(await mayUse("owner"))) return null;
  const store = await openOwnerStore();
  return store.viewer.role === "sitter" ? null : store;
}

/** The same, but a closed account gets null too. */
export async function currentOwner(): Promise<OwnerStore | null> {
  const store = await currentAccount();
  return store?.settings.deletion_requested_at ? null : store;
}

export type AdminCaller = AdminStore & { admin: NonNullable<AdminStore["admin"]> };

/** The caller as a platform admin, or null for everyone else. */
export async function currentAdmin(): Promise<AdminCaller | null> {
  if (!(await mayUse("admin"))) return null;
  const store = await openAdminStore();
  return store.admin ? Object.assign(store, { admin: store.admin }) : null;
}
