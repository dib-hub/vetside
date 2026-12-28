import { useTranslations } from "next-intl";
import { useId } from "react";

/** Holds everything on the sign-in screens that exists only because the data is made up. Delete it with the demo. */
export function DemoNote({ children }: { children: React.ReactNode }) {
  const t = useTranslations("auth.demo");
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col items-start gap-3 rounded-md border border-border bg-muted p-4 text-sm text-foreground"
    >
      <h2 id={id} className="font-semibold">
        {t("title")}
      </h2>
      {children}
    </section>
  );
}
