import type { Metadata } from "next";
import { Mona_Sans } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import icon from "@repo/ui/brand/mark-lit.svg";
import "./globals.css";

const mona = Mona_Sans({ subsets: ["latin"], axes: ["wdth"], variable: "--font-mona" });

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("app");
  return {
    title: { default: t("name"), template: `%s | ${t("name")}` },
    description: t("description"),
    icons: { icon: icon.src },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { common, error } = await getMessages(); // only what error.tsx needs, each area sends its own text
  return (
    <html lang={await getLocale()} className={mona.variable}>
      <body className="bg-background font-sans text-foreground">
        <NextIntlClientProvider messages={{ common, error }}>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
