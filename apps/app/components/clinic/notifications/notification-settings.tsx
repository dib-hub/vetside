"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { CHANNELS, NOTIFICATION_RULES, type NotificationKind } from "@/lib/clinic/notifications";
import { notificationChannelsSchema } from "@/lib/clinic/setup-schemas";
import { SetupForm } from "../setup/setup-form";

/** Which alerts someone gets, and where. */
// shortcut: everyone starts from the same choices, load their own when the backend stores them.
export function NotificationSettings({ kinds }: { kinds: NotificationKind[] }) {
  const t = useTranslations("notifications.settings");
  const form = useForm({
    resolver: zodResolver(notificationChannelsSchema),
    defaultValues: { channels: Object.fromEntries(kinds.map((kind) => [kind, [...NOTIFICATION_RULES[kind].channels]])) },
  });
  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <SetupForm form={form}>
        <table className="w-full border-y border-border text-sm">
          <caption className="pb-4 text-left">
            <span className="block text-base font-medium">{t("legend")}</span>
            <span className="text-muted-foreground">{t("own")}</span>
          </caption>
          <thead>
            <tr className="border-b border-border">
              <th scope="col" className="py-3 pr-2 text-left font-medium">
                {t("type")}
              </th>
              {CHANNELS.map((channel) => (
                <th key={channel} id={`channel-${channel}`} scope="col" className="w-16 px-1 py-3 text-center font-medium sm:w-28">
                  {t(`channels.${channel}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {kinds.map((kind) => (
              <tr key={kind}>
                <th id={`kind-${kind}`} scope="row" className="py-2 pr-2 text-left font-normal">
                  {t(`kinds.${kind}`)}
                </th>
                {CHANNELS.map((channel) => (
                  <td key={channel} className="text-center">
                    <label className="inline-flex size-11 items-center justify-center">
                      <input
                        type="checkbox"
                        value={channel}
                        aria-labelledby={`kind-${kind} channel-${channel}`}
                        defaultChecked={NOTIFICATION_RULES[kind].channels.includes(channel)}
                        className="size-5 accent-primary outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                        {...form.register(`channels.${kind}`)}
                      />
                    </label>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <section aria-labelledby="quiet-title" className="flex flex-col gap-1">
          <h2 id="quiet-title" className="font-medium">
            {t("quietTitle")}
          </h2>
          <p className="max-w-prose text-sm text-muted-foreground">{t("quiet")}</p>
        </section>
      </SetupForm>
    </div>
  );
}
