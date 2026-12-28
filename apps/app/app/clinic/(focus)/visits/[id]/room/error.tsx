"use client";

import { ErrorState } from "@/components/shared/error-state";

export default function RoomError({ retry }: { error: unknown; retry: () => void }) {
  return <ErrorState retry={retry} />;
}
