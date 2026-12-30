import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { AuthIntro } from "@/components/shared/auth/auth-intro";
import { AuthSkeleton } from "@/components/shared/auth/auth-skeleton";
import { DemoNote } from "@/components/shared/auth/demo-note";
import { InviteForm } from "@/components/shared/auth/invite-form";
import { Button } from "@/components/ui/button";
import { getClinic, getInvite } from "@/lib/clinic/data";
import { HOUSEHOLD_INVITE, HOUSEHOLD_OWNER, INVITED_SITTER } from "@/lib/sample-people";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.invite");
  return { title: t("pageTitle") };
}

export default function InvitePage({ params }: PageProps<"/invite/[token]">) {
  return (
    <Suspense fallback={<AuthSkeleton />}>
      <Invite params={params} />
    </Suspense>
  );
}

async function Invite({ params }: Pick<PageProps<"/invite/[token]">, "params">) {
  const { token } = await params;
  const [invite, clinic, t] = await Promise.all([getInvite(token), getClinic(), getTranslations()]);

  if (token === HOUSEHOLD_INVITE)
    return (
      <div className="flex flex-col gap-8">
        <AuthIntro title={t("auth.invite.household.title")} body={t("auth.invite.household.body", { name: HOUSEHOLD_OWNER.fullName, email: INVITED_SITTER.email })} />
        <InviteForm token={token} invitedName={INVITED_SITTER.fullName} />
        <DemoNote>
          <p>{t("auth.demo.householdInvite")}</p>
        </DemoNote>
      </div>
    );

  if (invite?.status !== "open") {
    // An unknown token reads the same as an expired one, so guessing tokens tells nobody anything.
    const reason = invite?.status === "accepted" ? "accepted" : "closed";
    return (
      <div className="flex flex-col items-start gap-8">
        <AuthIntro title={t(`auth.invite.${reason}.title`)} body={t(`auth.invite.${reason}.body`)} />
        <Button asChild>
          <Link href="/sign-in">{t("auth.invite.signIn")}</Link>
        </Button>
      </div>
    );
  }

  const { staff, invitedBy } = invite;
  return (
    <div className="flex flex-col gap-8">
      <AuthIntro
        title={t("auth.invite.title", { clinic: clinic.name })}
        body={t("auth.invite.body", { name: invitedBy.fullName, role: t(`roles.${staff.role}`), email: staff.email })}
      />
      <InviteForm token={token} invitedName={staff.fullName} />
      <DemoNote>
        <p>{t("auth.demo.invite")}</p>
      </DemoNote>
    </div>
  );
}
