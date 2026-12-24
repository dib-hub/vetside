"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Clinic, Estimate, Service } from "@/lib/clinic/data";
import { useTabList } from "../tab-data";
import { EstimateForm } from "./estimate-form";

/** An empty estimate for one pet. Saving or sending it opens the page of the estimate. */
export function NewEstimate({
  about,
  services,
  clinic,
  canSend,
}: {
  about: Pick<Estimate, "patientId" | "petName" | "ownerName" | "visitId" | "createdById">;
  services: Service[];
  clinic: Pick<Clinic, "now" | "settings">;
  canSend: boolean;
}) {
  const router = useRouter();
  const [, save] = useTabList<Estimate>("estimates", []);
  const [round, setRound] = useState(0);
  const wasSaved = useRef(false);
  const { currency, paymentPlanLinks } = clinic.settings;

  // Next keeps this page in memory after it is left. The next estimate must not start with the lines of this one.
  useEffect(
    () => () => {
      if (!wasSaved.current) return;
      wasSaved.current = false;
      setRound((previous) => previous + 1);
    },
    [],
  );

  function keep(draft: Pick<Estimate, "lines" | "depositCents">, sentAt: string | null) {
    // A second click, before the next page is there, would save it twice.
    if (wasSaved.current) return;
    wasSaved.current = true;
    const id = crypto.randomUUID();
    const status = sentAt ? "sent" : "draft";
    save({ id, ...about, ...draft, status, currency, sentAt, answeredAt: null, declinedReason: null });
    router.replace(`/clinic/estimates/${id}#status`);
  }

  return (
    <EstimateForm
      key={round}
      estimate={{ ownerName: about.ownerName, currency, lines: [], depositCents: 0 }}
      services={services}
      planLinks={paymentPlanLinks}
      onSave={(draft) => keep(draft, null)}
      onSend={canSend ? (draft) => keep(draft, clinic.now) : undefined}
    />
  );
}
