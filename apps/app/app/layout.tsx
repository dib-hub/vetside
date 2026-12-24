import type { Metadata } from "next";
import { Figtree, IBM_Plex_Mono, Newsreader } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import icon from "@repo/ui/brand/mark-solid.svg";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });
const newsreader = Newsreader({
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  variable: "--font-newsreader",
});
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("app");
  return {
    title: { default: t("name"), template: `%s | ${t("name")}` },
    description: t("description"),
    icons: { icon: icon.src },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { common, error } = await getMessages(); // what the root error page needs; each area adds its own text
  return (
    <html
      lang={await getLocale()}
      className={`${figtree.variable} ${newsreader.variable} ${plexMono.variable}`}
    >
      <body className="bg-background font-sans text-foreground">
        <NextIntlClientProvider messages={{ common, error }}>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
