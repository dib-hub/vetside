export const TEMPLATE_FIELDS = ["owner_name", "pet_name", "clinic_name", "visit_time", "link"] as const;
export type TemplateField = (typeof TEMPLATE_FIELDS)[number];

const PLACEHOLDER = /\{\{(.*?)\}\}/g;

const isField = (name: string): name is TemplateField => TEMPLATE_FIELDS.some((field) => field === name);

/** True when every {{placeholder}} is one we can fill, and no half-typed braces are left over. */
export function hasOnlyKnownFields(text: string): boolean {
  const names = [...text.matchAll(PLACEHOLDER)].map((match) => match[1] ?? "");
  return names.every(isField) && !/\{\{|\}\}/.test(text.replace(PLACEHOLDER, ""));
}

export function fillTemplate(text: string, values: Record<TemplateField, string>): string {
  return text.replace(PLACEHOLDER, (placeholder, name: string) => (isField(name) ? values[name] : placeholder));
}
