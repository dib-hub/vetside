import mark from "@repo/ui/brand/mark.svg";
import { getTranslations } from "next-intl/server";

/** The mark and wordmark, for dark panels. */
export async function Brand() {
  const t = await getTranslations("app");
  return (
    <p className="flex items-center gap-3.5 font-display text-xl font-medium tracking-[-0.01em]">
      {/* A mask lets the mark take the text colour, which an <img> cannot. */}
      <span
        aria-hidden
        className="size-7 bg-highlight"
        style={{ mask: `url("${mark.src}") center / contain no-repeat` }}
      />
      {t("name")}
    </p>
  );
}
