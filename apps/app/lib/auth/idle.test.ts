import { expect, test } from "vitest";
import { idleState } from "./idle";

test("the console warns at 28 minutes and locks at 30", () => {
  const minutes = (count: number) => count * 60_000;
  expect(idleState(0, minutes(28) - 1)).toBe("active");
  expect(idleState(0, minutes(28))).toBe("warning");
  expect(idleState(0, minutes(30) - 1)).toBe("warning");
  expect(idleState(0, minutes(30))).toBe("idle");
});
