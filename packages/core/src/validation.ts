// What can be wrong with an input. Each app shows its own text for these keys.
export type ValidationKey =
  | "required" | "too_long" | "pet_name" | "email" | "phone" | "dob" | "age" | "weight" | "microchip"
  | "date" | "future_date" | "not_future" | "before_birth" | "after_start" | "before_current" | "url" | "whole_number" | "reason";

export const key = (k: ValidationKey) => k;
