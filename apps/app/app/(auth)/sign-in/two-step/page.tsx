import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { AuthIntro } from "@/components/shared/auth/auth-intro";
import { AuthSkeleton } from "@/components/shared/auth/auth-skeleton";
import { CodeForm } from "@/components/shared/auth/code-form";
import { DemoNote } from "@/components/shared/auth/demo-note";
import { SwitchAccount } from "@/components/shared/auth/switch-account";
import { requireStep } from "@/lib/auth/session";
import { getTwoStepSetup } from "@/lib/clinic/data";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.twoStep");
  return { title: t("title") };
}

export default function TwoStepPage() {
  return (
    <Suspense fallback={<AuthSkeleton />}>
      <SetUpTwoStep />
    </Suspense>
  );
}

async function SetUpTwoStep() {
  await requireStep("set_up");
  const [{ secret, qrCode, demoCode }, t] = await Promise.all([getTwoStepSetup(), getTranslations("auth")]);

  return (
    <div className="flex flex-col gap-8">
      <AuthIntro title={t("twoStep.title")} body={t("twoStep.body")} />
      <ol className="flex list-decimal flex-col gap-6 pl-6 marker:text-muted-foreground">
        <li className="pl-2">{t("twoStep.openApp")}</li>
        <li className="pl-2">
          <p>{t("twoStep.scan")}</p>
          <Image src={qrCode} alt={t("twoStep.qrAlt")} width={176} height={176} className="my-4 rounded-md" />
          <p className="text-sm text-muted-foreground">{t("twoStep.key")}</p>
          <p className="font-medium select-all">{secret.match(/.{1,4}/g)?.join(" ")}</p>
        </li>
        <li className="pl-2">
          <p className="mb-4">{t("twoStep.confirm")}</p>
          <div className="flex flex-col gap-3">
            <CodeForm submitLabel={t("twoStep.submit")} />
            <SwitchAccount />
          </div>
        </li>
      </ol>
      <DemoNote>
        <p>{t("demo.code", { code: demoCode })}</p>
      </DemoNote>
    </div>
  );
}
