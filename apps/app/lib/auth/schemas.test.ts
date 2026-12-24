import { expect, test } from "vitest";
import { codeSchema, emailSchema } from "./schemas";

test("an email is trimmed and lower-cased", () => {
  expect(emailSchema.parse("  Dana.Whitfield@HarborLane.example ")).toBe("dana.whitfield@harborlane.example");
  expect(emailSchema.safeParse("dana.whitfield").success).toBe(false);
});

test("a code is six digits, with or without spaces", () => {
  expect(codeSchema.parse(" 012 345 ")).toBe("012345");
  for (const wrong of ["", "12345", "1234567", "12345a"]) {
    expect(codeSchema.safeParse(wrong).success).toBe(false);
  }
});
