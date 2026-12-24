import type { ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ErrorKey } from "@/lib/result";

/** Danger text always comes with an icon. */
export const Problem = ({ id, children }: { id?: string; children: ReactNode }) => (
  <span id={id} className="flex items-start gap-1 text-sm font-medium text-destructive">
    <CircleAlert aria-hidden className="h-5 w-4 shrink-0" strokeWidth={1.5} />
    <span className="wrap-anywhere">{children}</span>
  </span>
);

export function ActionError({ error }: { error: ErrorKey | null }) {
  const t = useTranslations("shared.errors");
  return <div role="alert">{error && <Problem>{t(error)}</Problem>}</div>;
}
