import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Brand } from "@/components/shared/brand";
import { clinicMessages } from "@/lib/clinic/browser-messages";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("auth");
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <header className="flex flex-col justify-between gap-12 bg-inverse px-4 py-4 text-inverse-foreground md:px-6 lg:sticky lg:top-0 lg:h-dvh lg:p-12">
        <Brand />
        <div className="hidden max-w-md flex-col gap-6 lg:flex">
          <p className="font-display text-4xl whitespace-pre-line xl:text-5xl xl:leading-14">{t("statement")}</p>
          <p className="max-w-sm">{t("statementDetail")}</p>
        </div>
      </header>
      <main className="px-4 py-12 md:px-6 lg:px-16 lg:py-24 xl:px-24">
        <div className="max-w-md">
          <NextIntlClientProvider messages={await clinicMessages()}>{children}</NextIntlClientProvider>
        </div>
      </main>
    </div>
  );
}
