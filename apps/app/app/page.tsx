import { redirect } from "next/navigation";
import { Suspense } from "react";
import { homePath } from "@/lib/auth/area";

/** The front door: nobody has to know the address of their own area. */
export default function Home() {
  return <Suspense><GoHome /></Suspense>;
}

async function GoHome(): Promise<never> {
  redirect((await homePath()) ?? "/sign-in");
}
