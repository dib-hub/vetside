"use client";

import { useRouter } from "next/navigation";
import { ActionButton } from "@/components/shared/action-button";
import { openThread } from "@/lib/actions/owner";

/** Opens the matching conversation, or starts it. */
export function MessageClinic({ petId, clinicId, topic, visitId = null, label }: { petId: string; clinicId: string; topic: string; visitId?: string | null; label: string }) {
  const router = useRouter();
  return <ActionButton label={label} action={() => openThread(petId, clinicId, topic, visitId)} onDone={({ id }) => router.push(`/app/messages?thread=${id}`)} />;
}
