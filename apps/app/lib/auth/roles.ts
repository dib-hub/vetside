import "server-only";
import { openAdminStore, type AdminStore } from "@/lib/admin/sample";
import { openOwnerStore, type OwnerStore } from "@/lib/owner/sample";

// shortcut: the caller comes from the sample data, read the Supabase session and role here once sign-in exists

/** The caller as a primary owner or co-owner. Sitters may only read care cards, so they get null. */
export async function currentOwner(): Promise<OwnerStore | null> {
  const store = await openOwnerStore();
  return store.viewer.role === "sitter" ? null : store;
}

export type AdminCaller = AdminStore & { admin: NonNullable<AdminStore["admin"]> };

/** The caller as a platform admin, or null for everyone else. */
export async function currentAdmin(): Promise<AdminCaller | null> {
  const store = await openAdminStore();
  return store.admin ? Object.assign(store, { admin: store.admin }) : null;
}
