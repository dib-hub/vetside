"use client";

import { useTranslations } from "next-intl";
import { DAY } from "@repo/core/owner/logic";
import { Button } from "@/components/shared/button";
import { keepAccount } from "@/lib/actions/owner";
import { Page } from "@/components/owner/page";
import { ActionError } from "@/components/shared/problem";
import { When } from "@/components/shared/time";
import { useRun } from "@/components/shared/use-run";
import { DownloadData } from "./settings";

/** All an owner sees between deleting the account and the day it is erased. */
export function ClosedAccount({ requestedAt, tz }: { requestedAt: string; tz: string }) {
  const t = useTranslations("owner.settings");
  const { run, pending, error } = useRun();
  return (
    <Page narrow title={t("closed_title")} intro={t.rich("deleting_on", { date: () => <When key="d" at={new Date(Date.parse(requestedAt) + 30 * DAY).toISOString()} tz={tz} /> })}>
      <div className="grid gap-2">
        <Button className="sm:justify-self-start" disabled={pending} // A full load, because the browser still remembers being sent home from every other page.
          onClick={() => run(keepAccount, () => location.reload())}>{t("keep_account")}</Button>
        <ActionError error={error} />
      </div>
      <DownloadData />
    </Page>
  );
}
