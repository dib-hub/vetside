"use client";

import { useEffect, useState } from "react";

const EVENT = "announce";
/** Tells screen readers what just happened, for results that only change the page visually. */
export const announce = (text: string) => dispatchEvent(new CustomEvent(EVENT, { detail: text }));

export function Announcer() {
  const [text, setText] = useState("");
  useEffect(() => {
    const listen = (e: Event) => e instanceof CustomEvent && setText(String(e.detail));
    addEventListener(EVENT, listen);
    return () => removeEventListener(EVENT, listen);
  }, []);
  return <p role="status" className="sr-only">{text}</p>;
}
