import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

/** Authenticator apps show codes as "123 456", so spaces are allowed. */
export const codeSchema = z
  .string()
  .transform((value) => value.replace(/\s/g, ""))
  .pipe(z.string().regex(/^\d{6}$/));

export const fullNameSchema = z.string().trim().min(1).max(100);
