import type { ComponentProps, ReactNode } from "react";

/** Keeps extra detail closed until someone asks for it. */
export function Disclosure({ label, children, ...props }: ComponentProps<"details"> & { label: ReactNode }) {
  return (
    <details {...props}>
      <summary className="min-h-11 cursor-pointer content-center text-sm font-medium text-primary">{label}</summary>
      {children}
    </details>
  );
}
