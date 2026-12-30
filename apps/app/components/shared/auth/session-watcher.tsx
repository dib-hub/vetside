import { Suspense } from "react";
import { sessionMark } from "@/lib/auth/area";
import { WatchSession } from "./watch-session";

export function SessionWatcher() {
  return <Suspense><Watch /></Suspense>;
}

async function Watch() {
  return <WatchSession who={await sessionMark()} />;
}
