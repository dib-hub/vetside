import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { VideoRoom } from "@/components/owner/video-room";
import { getOwner, getVisit } from "@/lib/owner/queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("owner.room"))("title") };
}

export default async function RoomPage({ params }: PageProps<"/app/visits/[id]/room">) {
  const { now, profile } = await getOwner();
  const visit = await getVisit((await params).id);
  if (!visit || visit.mode !== "video") notFound();
  return <VideoRoom visit={visit} serverNow={now} tz={profile.timezone} />;
}
