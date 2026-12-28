import type { Metadata } from "next";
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
  const t = await getTranslations("auth.code");
  return { title: t("title") };
}

export default function CodePage() {
  return (
    <Suspense fallback={<AuthSkeleton />}>
      <EnterCode />
    </Suspense>
  );
}

// Also the idle lock screen: a locked console asks for the same code.
async function EnterCode() {
  const [{ staff, step }, { demoCode }, t] = await Promise.all([
    requireStep("code", "locked"),
    getTwoStepSetup(),
    getTranslations(),
  ]);
  const isLocked = step === "locked";

  return (
    <div className="flex flex-col gap-8">
      {isLocked ? (
        <AuthIntro title={t("auth.locked.title")} body={t("auth.locked.body", { name: staff.fullName })} />
      ) : (
        <AuthIntro title={t("auth.code.title")} body={t("auth.code.body", { app: t("app.name"), email: staff.email })} />
      )}
      <div className="flex flex-col gap-3">
        <CodeForm submitLabel={t(isLocked ? "auth.locked.submit" : "auth.code.submit")} />
        <SwitchAccount />
      </div>
      <DemoNote>
        <p>{t("auth.demo.code", { code: demoCode })}</p>
      </DemoNote>
    </div>
  );
}
