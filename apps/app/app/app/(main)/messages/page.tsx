import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Page } from "@/components/owner/page";
import { Panel } from "@/components/shared/panel";
import { Column, Columns } from "@/components/shared/columns";
import { Banner } from "@/components/shared/banner";
import { Empty } from "@/components/shared/empty";
import { LinkButton } from "@/components/shared/link-button";
import { LinkRow, List } from "@/components/shared/list";
import { When } from "@/components/shared/time";
import { MessagePhoto } from "@/components/owner/message-photo";
import { Composer } from "@/components/owner/messages";
import { getOwner, getThreads } from "@/lib/owner/queries";
import type { Message } from "@/lib/owner/types";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("owner.messages"))("title") };
}

export default async function Messages({ searchParams }: PageProps<"/app/messages">) {
  const { profile } = await getOwner();
  const [q, t, threads] = await Promise.all([searchParams, getTranslations("owner.messages"), getThreads()]);
  const tz = profile.timezone;
  const thread = threads.find((x) => x.id === q.thread);
  // The visit's date tells two conversations about the same service apart.
  const about = (x: (typeof threads)[number]) => <>{t("about", { pet: x.pet_name, clinic: x.clinic.name })}{x.visit_at && <>, <When at={x.visit_at} tz={tz} /></>}</>;
  // A conversation counts once it has a message, so opening one and leaving adds nothing to the list.
  const started = threads.filter((x) => x.messages.length > 0 || x === thread);
  const preview = (m?: Message) => m && (m.body || t("photos", { count: m.photos.length }));
  const list = (
    <List>
      {started.map((x) => (
        <li key={x.id}>
          <LinkRow href={`/app/messages?thread=${x.id}`} current={x === thread}>
            <span className="font-medium">{x.topic}</span>
            <span className="block text-sm text-muted-foreground">{about(x)}</span>
            <span className="block truncate text-sm">{preview(x.messages.at(-1))}</span>
          </LinkRow>
        </li>
      ))}
    </List>
  );

  if (thread)
    return (
      <Page title={thread.topic} intro={about(thread)} back={{ href: "/app/messages", label: t("title") }} action={thread.visit_id ? <LinkButton variant="outline" href={`/app/visits/${thread.visit_id}`}>{t("see_visit")}</LinkButton> : thread.estimate_id && <LinkButton variant="outline" href={`/app/estimates/${thread.estimate_id}`}>{t("see_estimate")}</LinkButton>}>
        <Columns className="lg:grid-flow-row lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div className="max-lg:hidden">{list}</div>
          <Column>
            <Banner tone="warning">
              <strong className="font-semibold">{t("not_emergency")}</strong> {t("hours", { hours: thread.clinic.hours })}
            </Banner>
            <ol className="grid gap-4">
              {thread.messages.map((m) => (
                <li key={m.id} className={m.from === "owner" ? "ml-12 max-w-lg justify-self-end" : "mr-12 max-w-lg justify-self-start"}>
                  <div className={m.from === "owner" ? "rounded-2xl rounded-br-sm bg-accent px-4 py-3 text-accent-foreground" : "rounded-2xl rounded-bl-sm border bg-card px-4 py-3"}>
                    <p className="break-words whitespace-pre-line">{m.body}</p>
                    {m.photos.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {m.photos.map((src, i) => <MessagePhoto key={i} src={src} name={t("photo", { number: i + 1 })} />)}
                      </div>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{m.sender_name}, <When at={m.created_at} tz={tz} as="stamp" /></p>
                </li>
              ))}
              {!thread.messages.length && <li className="text-muted-foreground">{t("first_message")}</li>}
            </ol>
            <Composer key={thread.id} threadId={thread.id} />
          </Column>
        </Columns>
      </Page>
    );

  return (
    <Page title={t("title")} back={{ href: "/app/more", label: t("back") }}>
      {started.length ? (
        <Columns className="lg:mt-8 lg:grid-flow-row lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          {list}
          <Panel className="grid place-items-center py-24 text-muted-foreground max-lg:hidden">{t("pick")}</Panel>
        </Columns>
      ) : (
        <Empty title={t("empty")} action={<LinkButton href="/app/check">{t("start")}</LinkButton>}>{t("empty_body")}</Empty>
      )}
    </Page>
  );
}
