"use client";

import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";

/** A photo in a conversation. Opens larger when tapped. */
export function MessagePhoto({ src, name }: { src: string; name: string }) {
  return (
    <Dialog>
      <DialogTrigger className="grid min-h-11 min-w-11 cursor-zoom-in place-items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        {/* eslint-disable-next-line @next/next/no-img-element -- signed, short-lived links */}
        <img src={src} alt={name} className="size-32 rounded-lg object-cover" />
      </DialogTrigger>
      <DialogContent title={name} className="max-w-4xl">
        {/* eslint-disable-next-line @next/next/no-img-element -- signed, short-lived links */}
        <img src={src} alt={name} className="mx-auto max-h-[75svh] max-w-full rounded-lg" />
      </DialogContent>
    </Dialog>
  );
}
