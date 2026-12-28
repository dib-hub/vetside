import "server-only";
import { refresh } from "next/cache";
import type { z } from "zod";
import { homePath } from "@/lib/auth/area";
import { fail, type Result } from "@/lib/result";

/** Every server action goes through here: check the input, check the role, then call a function in lib/ that writes the audit row. */
export function action<Input extends z.ZodTuple, Caller, Data>(
  input: Input,
  caller: () => Promise<Caller | null>,
  work: (caller: Caller, ...args: z.output<Input>) => Result<Data> | Promise<Result<Data>>,
  { changes = true } = {},
) {
  return async (...args: z.input<Input>): Promise<Result<Data>> => {
    const parsed = input.safeParse(args);
    if (!parsed.success) return fail("invalid");
    const who = await caller();
    // Signed out in another tab, or here for too long.
    if (!who) return fail((await homePath()) ? "not_allowed" : "signed_out");
    const result = await work(who, ...parsed.data);
    if (changes && result.ok) refresh();
    return result;
  };
}
