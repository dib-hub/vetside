"use server";

import { z } from "zod";
import { locale, reason, redFlagItems, redFlagSpecies, region, reviewer, ruleForm, ruleKey, templateKind, templateSchema, testVisit } from "@/lib/admin/schemas";
import * as admin from "@/lib/admin/service";
import { currentAdmin } from "@/lib/auth/callers";
import { action } from "./action";

const id = z.uuid();
const version = z.number().int().min(0);
const savedAt = z.iso.datetime().nullable();

export const pauseClinic = action(z.tuple([id, reason]), currentAdmin, admin.pauseClinic);
export const restoreClinic = action(z.tuple([id, reason]), currentAdmin, admin.restoreClinic);

export const saveRule = action(z.tuple([region, ruleKey, ruleForm, version, id.nullable()]), currentAdmin, admin.saveRule);
export const withdrawRule = action(z.tuple([region, ruleKey, id, version]), currentAdmin, admin.withdrawRule);
export const testRules = action(z.tuple([testVisit]), currentAdmin, admin.testRules, { changes: false });

export const saveRedFlagDraft = action(z.tuple([redFlagSpecies, redFlagItems, savedAt]), currentAdmin, admin.saveRedFlagDraft);
export const discardRedFlagDraft = action(z.tuple([redFlagSpecies, savedAt]), currentAdmin, admin.discardRedFlagDraft);
export const publishRedFlags = action(z.tuple([redFlagSpecies, redFlagItems, reviewer, version, savedAt]), currentAdmin, admin.publishRedFlags);

export const saveTemplate = action(z.tuple([templateKind, locale, templateSchema, savedAt]), currentAdmin, admin.saveTemplate);

export const startBreakGlass = action(z.tuple([id, reason]), currentAdmin, admin.startBreakGlass);
export const getOpenAccess = action(z.tuple([]), currentAdmin, admin.getOpenAccess, { changes: false });
