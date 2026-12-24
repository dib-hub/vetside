import type { MetadataRoute } from "next";
import { getTranslations } from "next-intl/server";
import icon from "@repo/ui/brand/mark-solid.svg";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const [shared, t] = await Promise.all([getTranslations("shared.common"), getTranslations("owner.app")]);
  return { name: shared("brand"), short_name: shared("brand"), description: t("description"), start_url: "/app", display: "standalone", icons: [{ src: icon.src, sizes: "any", type: "image/svg+xml" }] };
}
