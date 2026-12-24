import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Inbox } from "@/components/clinic/messages/inbox";
import { ScreenHeader } from "@/components/clinic/screen-header";
import { SectionSkeleton } from "@/components/clinic/section-skeleton";
import { StaffOnly } from "@/components/clinic/staff-only";
import { can } from "@/lib/auth/roles";
import { getStaff } from "@/lib/auth/session";
import { getClinic, getStaffMembers, getTemplates, getThreads, getVisits } from "@/lib/clinic/data";
import { isOpenAt } from "@/lib/clinic/messages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("console.screens");
  return { title: t("messages") };
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<SectionSkeleton />}>
      <StaffOnly capability="messages.view" screen="messages">
        <Messages />
      </StaffOnly>
    </Suspense>
  );
}

async function Messages() {
  const [viewer, clinic, threads, visits, templates, staff, t] = await Promise.all([
    getStaff(),
    getClinic(),
    getThreads(),
    getVisits(),
    getTemplates(),
    getStaffMembers(),
    getTranslations("console.screens"),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader title={t("messages")} />
      <Inbox
        saved={can(viewer, "follow-ups.view") ? threads : threads.map((thread) => ({ ...thread, followUpId: null }))}
        visits={visits.filter(({ id }) => threads.some(({ visitId }) => visitId === id))}
        savedReplies={templates.filter(({ kind }) => kind === "saved_reply")}
        // Shown only while the clinic is closed.
        autoReply={isOpenAt(clinic, clinic.now) ? undefined : templates.find(({ kind }) => kind === "auto_reply")}
        people={staff.map(({ id, fullName }) => ({ id, name: fullName }))}
        viewerId={viewer.id}
        canSend={can(viewer, "messages.send")}
        clinic={{ name: clinic.name, now: clinic.now, timeZone: clinic.timezone }}
      />
    </div>
  );
}
