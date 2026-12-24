"use client";

import { createContext, useContext, useState } from "react";
import type { Intake, Plan, RuleDecision, VcprEvent, VisitNote } from "@/lib/clinic/data";

/** What staff write about one visit, beside the visit itself. */
export type VisitFile = {
  intake: Intake | null;
  note: VisitNote | null;
  plan: Plan | null;
  decision: RuleDecision | null;
};

type VisitFiles = {
  changes: Record<string, Partial<VisitFile>>;
  change: (visitId: string, parts: Partial<VisitFile>) => void;
  exams: VcprEvent[];
  addExam: (exam: VcprEvent) => void;
};

const VisitFilesContext = createContext<VisitFiles | null>(null);

/**
 * What changed in the intakes and visits, so the queue and the workspace show the same.
 * shortcut: the changes live in this tab only, replace them with server actions when the backend exists.
 */
export function VisitFilesProvider({ children }: { children: React.ReactNode }) {
  const [changes, setChanges] = useState<VisitFiles["changes"]>({});
  const [exams, setExams] = useState<VcprEvent[]>([]);

  function change(visitId: string, parts: Partial<VisitFile>) {
    setChanges((previous) => ({ ...previous, [visitId]: { ...previous[visitId], ...parts } }));
  }

  return (
    <VisitFilesContext value={{ changes, change, exams, addExam: (exam) => setExams((previous) => [...previous, exam]) }}>
      {children}
    </VisitFilesContext>
  );
}

function useVisitFiles() {
  const files = useContext(VisitFilesContext);
  if (!files) throw new Error("This component needs a VisitFilesProvider around it");
  return files;
}

/** The saved parts of a visit's file with the changes of this tab. */
export function useVisitFile<Parts extends Partial<VisitFile>>(visitId: string, saved: Parts) {
  const { changes, change } = useVisitFiles();
  return [{ ...saved, ...changes[visitId] }, (parts: Partial<VisitFile>) => change(visitId, parts)] as const;
}

/** The exams of every patient, with those recorded in this tab. */
export const useAllExams = (saved: VcprEvent[]): VcprEvent[] => [...saved, ...useVisitFiles().exams];

/** Every exam of one patient that counts for the vet-client-patient relationship. */
export function useExams(patientId: string, saved: VcprEvent[]) {
  const { exams, addExam } = useVisitFiles();
  const all: VcprEvent[] = [...saved, ...exams.filter((exam) => exam.patientId === patientId)];
  return [all, addExam] as const;
}
