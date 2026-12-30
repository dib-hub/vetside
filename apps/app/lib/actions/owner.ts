"use server";

import {
  accessSchema, bookingSchema, careCardSchema, checkInSchema, consentsSchema, DECLINE_REASONS, email, householdSchema, insuranceSchema, inviteSchema, itemSchema,
  locationSchema, messageSchema, notifySchema, petSchema, photo, profileSchema, SHARE_HOURS, SHARE_SCOPES, timezoneSchema,
} from "@repo/core/owner/schemas";
import { MAX_FILE_BYTES, MAX_FILES } from "@repo/core/owner/logic";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { currentAccount, currentOwner } from "@/lib/auth/callers";
import * as owner from "@/lib/owner/service";
import { action } from "./action";

const id = z.uuid();
const none = z.tuple([]);
const one = z.tuple([id]);
const topic = z.string().trim().min(1).max(200);
const read = { changes: false };

export const saveLocation = action(z.tuple([locationSchema, timezoneSchema]), currentOwner, owner.saveLocation);
export const saveHousehold = action(z.tuple([householdSchema]), currentOwner, owner.saveHousehold);
export const saveFirstPet = action(z.tuple([petSchema, photo]), currentOwner, owner.saveFirstPet);
export const onboardingBack = action(none, currentOwner, owner.onboardingBack);
export const finishClinicStep = action(none, currentOwner, owner.finishClinicStep);
export const saveConsents = action(z.tuple([consentsSchema]), currentOwner, owner.saveConsents);

export const searchClinics = action(z.tuple([z.string().trim().min(1).max(100)]), currentOwner, owner.searchClinics, read);
export const linkClinic = action(one, currentOwner, owner.linkClinic);
export const unlinkClinic = action(one, currentOwner, owner.unlinkClinic);
export const shareRecords = action(one, currentOwner, owner.shareRecords);
export const inviteClinic = action(z.tuple([z.string().trim().min(1).max(100), email]), currentOwner, owner.inviteClinic);
export const resendClinicInvite = action(one, currentOwner, owner.resendClinicInvite);
export const setPetClinic = action(z.tuple([id, id]), currentOwner, owner.setPetClinic);
export const getClinicInvite = action(none, currentOwner, owner.getClinicInvite, read);

export const createPet = action(z.tuple([petSchema, photo]), currentOwner, owner.createPet);
export const updatePet = action(z.tuple([id, petSchema, photo]), currentOwner, owner.updatePet);
export const saveInsurance = action(z.tuple([id, insuranceSchema.nullable()]), currentOwner, owner.saveInsurance);
export const saveCareCard = action(z.tuple([id, careCardSchema]), currentOwner, owner.saveCareCard);
export const markPassedAway = action(z.tuple([id, z.iso.date()]), currentOwner, owner.markPassedAway);
export const undoPassedAway = action(one, currentOwner, owner.undoPassedAway);
export const removePet = action(one, currentOwner, owner.removePet);
export const setPlanItem = action(z.tuple([id, id, z.boolean()]), currentOwner, owner.setPlanItem);

const upload = z.object({ name: z.string().min(1).max(255), type: z.enum(["application/pdf", "image/jpeg", "image/png", "image/webp"]), size: z.number().int().positive().max(MAX_FILE_BYTES) });
export const uploadRecords = action(z.tuple([id, z.array(upload).min(1).max(MAX_FILES)]), currentOwner, owner.uploadRecords);
export const confirmRecordItems = action(z.tuple([id, z.array(id).min(1), z.record(id, itemSchema)]), currentOwner, owner.confirmRecordItems);
export const discardRecordItems = action(z.tuple([id, z.array(id).min(1)]), currentOwner, owner.discardRecordItems);
export const addRecordItem = action(z.tuple([id, id.nullable(), itemSchema]), currentOwner, owner.addRecordItem);
export const updateRecordItem = action(z.tuple([id, itemSchema]), currentOwner, owner.updateRecordItem);
export const removeRecordItem = action(one, currentOwner, owner.removeRecordItem);
export const setMedicineStopped = action(z.tuple([id, z.boolean()]), currentOwner, owner.setMedicineStopped);
export const removeRecord = action(one, currentOwner, owner.removeRecord);
export const finishRecord = action(one, currentOwner, owner.finishRecord);

export const createShareLink = action(z.tuple([id, z.enum(SHARE_SCOPES), z.literal(SHARE_HOURS)]), currentOwner, owner.createShareLink);
export const revokeShareLink = action(one, currentOwner, owner.revokeShareLink);

export const tellClinic = action(z.tuple([id, z.string().max(200), topic]), currentOwner, owner.tellClinic);
export const messageAboutCheck = action(one, currentOwner, async (s, checkId) => {
  const t = await getTranslations("owner.check");
  return owner.messageAboutCheck(s, checkId, t("message_topic"), (c) =>
    [
      t("message_body", { problem: t(`problem_${c.problem}`), since: t(`since_${c.since}`), eating: t(`amount_${c.eating}`), energy: t(`energy_${c.energy}`), vomiting: t(`count_${c.vomiting_count}`) }),
      c.details,
      ...c.attachments.filter((a) => !a.preview).map((a) => a.name),
    ].filter(Boolean).join("\n"));
});
export const submitCheckIn = action(z.tuple([checkInSchema, z.array(z.string().max(200)).max(200)]), currentOwner, owner.submitCheckIn);

export const checkRules = action(z.tuple([id, id, id.nullable(), z.iso.datetime().nullable()]), currentOwner, owner.checkRules, read);
export const getSlots = action(z.tuple([id, id, id.nullable()]), currentOwner, owner.getSlots, read);
export const createBooking = action(z.tuple([bookingSchema]), currentOwner, owner.createBooking);
export const releaseHold = action(one, currentOwner, owner.releaseHold);
export const samplePayVisit = action(one, currentOwner, owner.samplePayVisit);
export const cancelVisit = action(one, currentOwner, owner.cancelVisit);
export const rescheduleVisit = action(z.tuple([id, z.iso.datetime()]), currentOwner, owner.rescheduleVisit);
export const getJoinToken = action(one, currentOwner, owner.getJoinToken, read);
export const rateVisit = action(z.tuple([id, z.number().int().min(1).max(5), z.string().trim().max(2000)]), currentOwner, owner.rateVisit);

export const acceptEstimate = action(one, currentOwner, owner.acceptEstimate);
export const declineEstimate = action(z.tuple([id, z.enum(DECLINE_REASONS)]), currentOwner, owner.declineEstimate);

export const openThread = action(z.tuple([id, id, topic, id.nullable(), id.nullable()]), currentOwner, owner.openThread);
export const sendMessage = action(z.tuple([id, messageSchema]), currentOwner, owner.sendMessage);

export const snoozeReminder = action(z.tuple([id, z.boolean()]), currentOwner, owner.snoozeReminder);
export const completeReminder = action(z.tuple([id, z.boolean()]), currentOwner, owner.completeReminder);
export const markNotificationsRead = action(z.tuple([id.nullable()]), currentOwner, owner.markNotificationsRead);
export const readNotices = action(z.tuple([z.string().startsWith("/app").max(500)]), currentOwner, owner.readNotices);

export const inviteMember = action(z.tuple([inviteSchema]), currentOwner, owner.inviteMember);
export const resendInvite = action(one, currentOwner, owner.resendInvite);
export const updateMember = action(z.tuple([id, accessSchema]), currentOwner, owner.updateMember);
export const renameHousehold = action(z.tuple([householdSchema]), currentOwner, owner.renameHousehold);
export const removeMember = action(one, currentOwner, owner.removeMember);

export const removeCard = action(one, currentOwner, owner.removeCard);
export const updateProfile = action(z.tuple([profileSchema, photo]), currentOwner, owner.updateProfile);
export const resendEmailChange = action(none, currentOwner, owner.resendEmailChange, read);
export const cancelEmailChange = action(none, currentOwner, owner.cancelEmailChange);
export const turnOnVisitAlerts = action(none, currentOwner, owner.turnOnVisitAlerts);
export const savePreferences = action(z.tuple([notifySchema]), currentOwner, owner.savePreferences);
export const setAccountOption = action(z.tuple([z.enum(["two_factor", "google_linked"]), z.boolean()]), currentOwner, owner.setAccountOption);
export const startTwoFactor = action(none, currentOwner, owner.startTwoFactor, read);
export const confirmTwoFactor = action(z.tuple([z.string().regex(/^\d{6}$/)]), currentOwner, owner.confirmTwoFactor);
export const signOutEverywhere = action(none, currentOwner, owner.signOutEverywhere);
export const revokeConsent = action(one, currentOwner, owner.revokeConsent);
export const exportMyData = action(none, currentAccount, owner.exportMyData, read);
export const deleteAccount = action(none, currentOwner, owner.deleteAccount);
export const keepAccount = action(none, currentAccount, owner.keepAccount);
