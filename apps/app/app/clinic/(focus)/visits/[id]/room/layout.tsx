import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { FocusHeader } from "@/components/clinic/focus-header";
import { IdleLock } from "@/components/clinic/idle-lock";

type Props = LayoutProps<"/clinic/visits/[id]/room">;

export default function RoomLayout({ children, params }: Props) {
  return (
    <div className="min-h-dvh">
      <Suspense fallback={<div className="mb-8 h-16 bg-inverse" />}>
        <Header params={params} />
      </Suspense>
      <main className="mx-auto max-w-7xl px-4 py-6 md:px-6">{children}</main>
      <IdleLock />
    </div>
  );
}

async function Header({ params }: Pick<Props, "params">) {
  const [{ id }, t] = await Promise.all([params, getTranslations("room")]);
  return <FocusHeader href={`/clinic/visits/${id}`} label={t("back")} />;
}
