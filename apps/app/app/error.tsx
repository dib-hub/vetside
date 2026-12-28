"use client";

import { ErrorState } from "@/components/shared/error-state";

// Catches what nested error files cannot: a failure in a layout, such as the console sidebar.
export default function RootError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="px-4 md:px-6">
      <ErrorState retry={retry} />
    </main>
  );
}
