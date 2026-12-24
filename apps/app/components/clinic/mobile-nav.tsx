"use client";

import { MenuIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ConsoleNav, type NavScreen } from "./console-nav";

export function MobileNav({ screens, clinicName }: { screens: NavScreen[]; clinicName: string }) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" aria-label={t("console.openMenu")}>
          <MenuIcon aria-hidden strokeWidth={1.5} />
        </Button>
      </SheetTrigger>
      <SheetContent
        closeLabel={t("common.close")}
        className="gap-6 bg-inverse px-3 py-4 text-inverse-foreground"
      >
        <SheetTitle className="px-3 pt-2 pr-12 font-medium">{clinicName}</SheetTitle>
        <SheetDescription className="sr-only">{t("console.menuDescription")}</SheetDescription>
        <ConsoleNav screens={screens} onNavigate={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}
