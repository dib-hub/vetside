"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

/** A conversation that opens at its newest message, and follows when one is added. */
export function StayAtEnd({ count, label, children }: { count: number; label: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [count]);
  return (
    <div ref={box} role="log" aria-label={label} tabIndex={0} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-6 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring md:px-8">
      {children}
    </div>
  );
}
