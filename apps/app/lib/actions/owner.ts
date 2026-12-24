"use server";

import {
  bookingSchema, careCardSchema, checkInSchema, consentsSchema, DECLINE_REASONS, email, householdSchema, insuranceSchema, inviteSchema, itemSchema,
  locationSchema, messageSchema, notifySchema, petSchema, photo, profileSchema, SHARE_HOURS, SHARE_SCOPES, timezoneSchema,
} from "@repo/core/owner/schemas";
import { MAX_FILE_BYTES, MAX_FILES } from "@repo/core/owner/logic";
import { z } from "zod";
import { currentOwner } from "@/lib/auth/callers";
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
export const finishClinicStep = action(none, currentOwner, owner.finishClinicStep);
export const saveConsents = action(z.tuple([consentsSchema]), currentOwner, owner.saveConsents);

export const searchClinics = action(z.tuple([z.string().trim().min(1).max(100)]), currentOwner, owner.searchClinics, read);
export const linkClinic = action(one, currentOwner, owner.linkClinic);
export const unlinkClinic = action(one, currentOwner, owner.unlinkClinic);
export const shareRecords = action(one, currentOwner, owner.shareRecords);
export const inviteClinic = action(z.tuple([z.string().trim().min(1).max(100), email]), currentOwner, owner.inviteClinic, read);

export const createPet = action(z.tuple([petSchema, photo]), currentOwner, owner.createPet);
export const updatePet = action(z.tuple([id, petSchema, photo]), currentOwner, owner.updatePet);
export const saveInsurance = action(z.tuple([id, insuranceSchema]), currentOwner, owner.saveInsurance);
export const saveCareCard = action(z.tuple([id, careCardSchema]), currentOwner, owner.saveCareCard);
export const markPassedAway = action(one, currentOwner, owner.markPassedAway);
export const setPlanItem = action(z.tuple([id, id, z.boolean()]), currentOwner, owner.setPlanItem);

const upload = z.object({ name: z.string().min(1).max(255), type: z.enum(["application/pdf", "image/jpeg", "image/png", "image/webp"]), size: z.number().int().positive().max(MAX_FILE_BYTES) });
export const uploadRecords = action(z.tuple([id, z.array(upload).min(1).max(MAX_FILES)]), currentOwner, owner.uploadRecords);
export const confirmRecordItems = action(z.tuple([id, z.array(id).min(1), z.record(id, itemSchema)]), currentOwner, owner.confirmRecordItems);
export const discardRecordItems = action(z.tuple([id, z.array(id).min(1)]), currentOwner, owner.discardRecordItems);
export const addRecordItem = action(z.tuple([id, id, itemSchema]), currentOwner, owner.addRecordItem);
export const finishRecord = action(one, currentOwner, owner.finishRecord);

export const createShareLink = action(z.tuple([id, z.enum(SHARE_SCOPES), z.literal(SHARE_HOURS)]), currentOwner, owner.createShareLink);
export const revokeShareLink = action(one, currentOwner, owner.revokeShareLink);

export const tellClinic = action(z.tuple([id, z.string().max(60), topic]), currentOwner, owner.tellClinic);
export const submitCheckIn = action(z.tuple([checkInSchema]), currentOwner, owner.submitCheckIn);

export const checkRules = action(z.tuple([id, id, id.nullable(), z.iso.datetime().nullable()]), currentOwner, owner.checkRules, read);
export const getSlots = action(z.tuple([id, id, id.nullable()]), currentOwner, owner.getSlots, read);
export const createBooking = action(z.tuple([bookingSchema]), currentOwner, owner.createBooking);
export const samplePayVisit = action(one, currentOwner, owner.samplePayVisit);
export const cancelVisit = action(one, currentOwner, owner.cancelVisit);
export const rescheduleVisit = action(z.tuple([id, z.iso.datetime()]), currentOwner, owner.rescheduleVisit);
export const getJoinToken = action(one, currentOwner, owner.getJoinToken, read);
export const rateVisit = action(z.tuple([id, z.number().int().min(1).max(5), z.string().trim().max(2000)]), currentOwner, owner.rateVisit);

export const acceptEstimate = action(one, currentOwner, owner.acceptEstimate);
export const declineEstimate = action(z.tuple([id, z.enum(DECLINE_REASONS)]), currentOwner, owner.declineEstimate);

export const openThread = action(z.tuple([id, id, topic, id.nullable()]), currentOwner, owner.openThread);
export const sendMessage = action(z.tuple([id, messageSchema]), currentOwner, owner.sendMessage);

export const snoozeReminder = action(one, currentOwner, owner.snoozeReminder);
export const markNotificationsRead = action(z.tuple([id.nullable()]), currentOwner, owner.markNotificationsRead);

export const inviteMember = action(z.tuple([inviteSchema]), currentOwner, owner.inviteMember);
export const removeMember = action(one, currentOwner, owner.removeMember);

export const removeCard = action(one, currentOwner, owner.removeCard);
export const updateProfile = action(z.tuple([profileSchema, photo]), currentOwner, owner.updateProfile);
export const savePreferences = action(z.tuple([notifySchema]), currentOwner, owner.savePreferences);
export const setAccountOption = action(z.tuple([z.enum(["two_factor", "google_linked"]), z.boolean()]), currentOwner, owner.setAccountOption);
export const startTwoFactor = action(none, currentOwner, owner.startTwoFactor, read);
export const confirmTwoFactor = action(z.tuple([z.string().regex(/^\d{6}$/)]), currentOwner, owner.confirmTwoFactor);
export const signOutEverywhere = action(none, currentOwner, owner.signOutEverywhere);
export const revokeConsent = action(one, currentOwner, owner.revokeConsent);
export const exportMyData = action(none, currentOwner, owner.exportMyData, read);
export const deleteAccount = action(none, currentOwner, owner.deleteAccount);
export const keepAccount = action(none, currentOwner, owner.keepAccount);
