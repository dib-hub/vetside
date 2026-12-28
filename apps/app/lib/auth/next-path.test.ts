import { expect, test } from "vitest";
import { isInside } from "./next-path";

test("after signing in, only a page of the own area is opened", () => {
  expect(["/app", "/app/visits/1", "/app?tab=x"].map((p) => isInside(p, "/app"))).toEqual([true, true, true]);
  expect(["/admin/rules", "/apple", "//evil.example/app", "https://evil.example/app", "/sign-in", ""].map((p) => isInside(p, "/app"))).toEqual(Array(6).fill(false));
});
