"use client";

import { DownloadIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toCsv } from "@/lib/clinic/csv";

/** Saves the shown numbers as a file, made in the browser. */
export function ExportButton({ rows, fileName }: { rows: string[][]; fileName: string }) {
  const t = useTranslations("reports.export");
  const [saved, setSaved] = useState<string | null>(null);

  function save() {
    const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    // The browser reads the file only after this click is over.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setSaved(fileName);
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p role="status" className="text-sm wrap-break-word empty:sr-only">
        {saved === fileName && t("done", { file: saved })}
      </p>
      <Button variant="outline" onClick={save}>
        <DownloadIcon aria-hidden strokeWidth={1.5} />
        {t("action")}
      </Button>
    </div>
  );
}
