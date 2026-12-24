"use client";

import { useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";
import { useTranslations } from "next-intl";

function subscribe(onChange: () => void) {
  addEventListener("online", onChange);
  addEventListener("offline", onChange);
  return () => {
    removeEventListener("online", onChange);
    removeEventListener("offline", onChange);
  };
}

export function OfflineBanner() {
  const t = useTranslations("shared.common");
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  return (
    <div role="status">
      {!online && (
        <p className="flex items-center justify-center gap-2 bg-inverse px-4 py-2 text-sm text-inverse-foreground">
          <WifiOff aria-hidden className="size-4" strokeWidth={1.5} />
          {t("offline")}
        </p>
      )}
    </div>
  );
}
