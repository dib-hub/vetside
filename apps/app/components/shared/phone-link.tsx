import type { ComponentProps, ReactNode } from "react";
import { showPhone } from "@repo/core/owner/logic";
import { textLink } from "./text-link";

/** Calls the number when tapped. Shows it in its usual form unless other text is given. */
export function PhoneLink({ number, children = showPhone(number), ...props }: ComponentProps<"a"> & { number: string; children?: ReactNode }) {
  return <a href={`tel:${number}`} className={textLink} {...props}>{children}</a>;
}
