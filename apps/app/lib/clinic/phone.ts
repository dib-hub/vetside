/** Returns the number in E.164 form, or null. A number without a country code is read as US or Canadian. */
export function toE164(text: string): string | null {
  const digits = text.replace(/[\s().-]/g, "");
  // US and Canadian numbers have exactly ten digits after +1; other countries differ.
  if (/^\+(1[2-9]\d{9}|[2-9]\d{7,14})$/.test(digits)) return digits;
  if (/^1?[2-9]\d{9}$/.test(digits)) return `+1${digits.slice(-10)}`;
  return null;
}

/** Spaces out US and Canadian numbers so they can be read; others stay in E.164 form. */
export function formatPhone(e164: string): string {
  return e164.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "+1 $1 $2 $3");
}
