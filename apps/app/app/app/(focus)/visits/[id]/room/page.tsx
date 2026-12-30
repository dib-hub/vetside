import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { VideoRoom } from "@/components/owner/video-room";
import { isUpcoming } from "@repo/core/owner/logic";
import { getOwner, getVisit } from "@/lib/owner/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("owner.room"))("title") };
}

export default async function RoomPage({ params }: PageProps<"/app/visits/[id]/room">) {
  const { now, profile } = await getOwner();
  const visit = await getVisit((await params).id);
  if (!visit || visit.mode !== "video") notFound();
  // These can't be joined, now or later. The visit page says why.
  if (visit.status === "pending_payment" || visit.pet.deceased_at || !isUpcoming(visit, now)) redirect(`/app/visits/${visit.id}`);
  return <VideoRoom visit={visit} serverNow={now} tz={profile.timezone} />;
}
