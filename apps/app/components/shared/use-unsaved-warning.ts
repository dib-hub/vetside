"use client";

import { useEffect } from "react";

/** Asks before a link or a closed tab throws away unsaved work. */
export function useUnsavedWarning(unsaved: boolean, question: string) {
  useEffect(() => {
    if (!unsaved) return;
    const onLeave = (e: BeforeUnloadEvent) => e.preventDefault();
    const onClick = (e: MouseEvent) => {
      const link = e.target instanceof Element && e.target.closest("a[href]:not([href^='#'])");
      if (link && !link.hasAttribute("target") && !confirm(question)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    addEventListener("beforeunload", onLeave);
    document.addEventListener("click", onClick, true);
    return () => {
      removeEventListener("beforeunload", onLeave);
      document.removeEventListener("click", onClick, true);
    };
  }, [unsaved, question]);
}
