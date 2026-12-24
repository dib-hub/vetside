import type messages from "@/messages/en-US.json";

export type ErrorKey = keyof (typeof messages)["shared"]["errors"];
export type Result<T = null> = { ok: true; data: T } | { ok: false; error: ErrorKey };

export const fail = (error: ErrorKey) => ({ ok: false, error }) as const;
export function ok(): { ok: true; data: null };
export function ok<T>(data: T): { ok: true; data: T };
export function ok(data: unknown = null) {
  return { ok: true, data };
}
