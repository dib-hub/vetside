"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useActionState, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { openDemoLink, requestSignInLink } from "@/lib/actions/auth/sign-in";
import type messages from "@/messages/en-US.json";
import { AuthIntro } from "./auth-intro";
import { DemoNote } from "./demo-note";
import { FieldForm } from "./field-form";

type DemoAccount = { fullName: string; role: keyof typeof messages.roles; email: string };

export function SignInForm({ accounts }: { accounts: DemoAccount[] }) {
  const t = useTranslations();
  const [email, setEmail] = useState("");
  const [isSent, setIsSent] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  // Next keeps this page in memory after leaving it, so without this a return visit would still show "check your email".
  useLayoutEffect(() => () => setIsSent(false), []);

  if (isSent) return <CheckEmail email={email} onChangeEmail={() => setIsSent(false)} />;

  return (
    <div className="flex flex-col gap-8">
      <AuthIntro title={t("auth.signIn.title")} body={t("auth.signIn.body")} />
      <FieldForm
        send={async (address) => {
          const result = await requestSignInLink(address);
          if (result.ok) {
            setEmail(address.trim());
            setIsSent(true);
          }
          return result;
        }}
        submitLabel={t("auth.signIn.submit")}
        inputRef={input}
        label={t("auth.signIn.email")}
        type="email"
        autoComplete="email"
        spellCheck={false}
        defaultValue={email}
        // Only when coming back from "check your email", where the button that had focus is gone.
        autoFocus={email !== ""}
      />
      <DemoNote>
        <p>{t("auth.demo.accounts")}</p>
        <ul className="grid w-full gap-2 sm:grid-cols-2">
          {accounts.map((account) => (
            <li key={account.email}>
              <Button
                variant="outline"
                className="h-auto w-full flex-col items-start gap-0 py-2"
                onClick={() => {
                  if (!input.current) return;
                  input.current.value = account.email;
                  input.current.focus();
                }}
              >
                {account.fullName}
                <span className="font-normal">{t(`roles.${account.role}`)}</span>
              </Button>
            </li>
          ))}
          <li>
            <Button
              asChild
              variant="outline"
              className="h-full min-h-11 w-full justify-start"
            >
              <Link href="/invite/demo-open">{t("auth.demo.openInvite")}</Link>
            </Button>
          </li>
          <li>
            <Button asChild variant="outline" className="h-full min-h-11 w-full justify-start">
              <Link href="/invite/demo-household">{t("auth.demo.openHouseholdInvite")}</Link>
            </Button>
          </li>
        </ul>
      </DemoNote>
    </div>
  );
}

function CheckEmail({ email, onChangeEmail }: { email: string; onChangeEmail: () => void }) {
  const t = useTranslations("auth");
  const tRoot = useTranslations();
  const heading = useRef<HTMLHeadingElement>(null);
  const [wasSentAgain, setWasSentAgain] = useState(false);
  const [isSending, startSending] = useTransition();
  const [failure, openLink, isOpening] = useActionState(() => openDemoLink(email, new URLSearchParams(location.search).get("next")), null);

  useEffect(() => heading.current?.focus(), []);

  return (
    <div className="flex flex-col gap-8">
      <AuthIntro headingRef={heading} title={t("sent.title")} body={t("sent.body", { email })} />
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          aria-busy={isSending}
          onClick={() => {
            setWasSentAgain(false);
            startSending(async () => {
              await requestSignInLink(email);
              setWasSentAgain(true);
            });
          }}
        >
          {t("sent.again")}
        </Button>
        <Button variant="outline" onClick={onChangeEmail}>
          {t("sent.change")}
        </Button>
        <p role="status" className="w-full text-sm">
          {wasSentAgain && t("sent.sentAgain")}
        </p>
      </div>
      <DemoNote>
        <p>{t("demo.noEmail")}</p>
        <div className="flex flex-wrap gap-3">
          <form action={openLink}>
            <Button type="submit" disabled={isOpening}>
              {t("demo.openLink")}
            </Button>
          </form>
          <Button asChild variant="outline">
            <Link href="/expired">{t("demo.openExpired")}</Link>
          </Button>
        </div>
        {failure && <p role="alert">{tRoot(failure.error)}</p>}
      </DemoNote>
    </div>
  );
}
