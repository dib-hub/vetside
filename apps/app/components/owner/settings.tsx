"use client";

import { startTransition, useOptimistic, useState, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { cn } from "cn";
import { useFormatter, useTranslations } from "next-intl";
import { TriangleAlert } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/shared/button";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/shared/native-select";
import { leave } from "@/components/shared/auth/leave";
import { cancelEmailChange, confirmTwoFactor, deleteAccount, exportMyData, resendEmailChange, revokeConsent, savePreferences, setAccountOption, shareRecords, signOutEverywhere, startTwoFactor, unlinkClinic, updateProfile } from "@/lib/actions/owner";
import { LOCALES } from "@repo/core";
import { showPhone } from "@repo/core/owner/logic";
import { NOTIFY_CHANNELS, NOTIFY_TYPES, profileSchema } from "@repo/core/owner/schemas";
import type { VisitRow } from "@/lib/owner/queries";
import type { NotifyMatrix, Profile } from "@/lib/owner/types";
import { ActionButton } from "@/components/shared/action-button";
import { ConfirmButton } from "@/components/shared/confirm-button";
import { aria, Field } from "@/components/shared/field";
import { PhotoField } from "@/components/shared/photo-field";
import { ActionError } from "@/components/shared/problem";
import { When } from "@/components/shared/time";
import { Checkbox } from "@/components/ui/checkbox";
import { NotifyMe } from "./install-prompt";
import { QrCode } from "./share";
import { RegionFields } from "./region-fields";
import { SendAgain } from "./send-again";
import { useRun } from "@/components/shared/use-run";
import { useUnsavedWarning } from "@/components/shared/use-unsaved-warning";

export function ProfileForm({ profile, pendingEmail, timezones }: { profile: Profile; pendingEmail: string | null; timezones: string[] }) {
  const t = useTranslations("owner.settings");
  const { run, pending, error } = useRun();
  const [photo, setPhoto] = useState(profile.avatar_path);
  const [saved, setSaved] = useState<"saved" | "confirm_email" | null>(null);
  const { register, control, handleSubmit, reset, formState: { errors, isDirty } } = useForm<z.input<typeof profileSchema>>({
    resolver: zodResolver(profileSchema, undefined, { raw: true }),
    defaultValues: {
      full_name: profile.full_name, email: profile.email, phone: showPhone(profile.phone ?? ""), address: profile.address ?? "", country: profile.country,
      subdivision: profile.subdivision ?? "", emergency_contact: profile.emergency_contact ?? "", weight_unit: profile.weight_unit, locale: profile.locale, timezone: profile.timezone,
    },
  });
  const country = useWatch({ control, name: "country" });
  const unsaved = isDirty || photo !== profile.avatar_path;
  useUnsavedWarning(unsaved, t("leave_unsaved"));
  const text = (name: "full_name" | "email" | "phone" | "address" | "emergency_contact", props: React.ComponentProps<"input"> = {}, hint?: string) => (
    <Field id={name} label={t(name)} hint={hint} error={errors[name]?.message}><Input {...props} {...aria(name, errors[name])} {...register(name)} /></Field>
  );
  return (
    <form noValidate className="grid gap-8" onSubmit={handleSubmit((v) => {
      setSaved(null);
      run(() => updateProfile(v, photo), (r) => {
        setSaved(r.confirm_email ? "confirm_email" : "saved");
        reset({ ...v, email: profile.email }); // still the current one, the new one shows below it as waiting
      });
    })}>
      <Group title={t("about_you")}>
        <div className="md:col-span-2"><PhotoField label={t("photo")} name={profile.full_name} photo={photo} onChange={setPhoto} /></div>
        {text("full_name", { autoComplete: "name" })}
        {text("phone", { type: "tel", autoComplete: "tel" })}
        {text("email", { type: "email", autoComplete: "email" }, t("email_hint"))}
        {text("emergency_contact", { autoComplete: "off" })}
        {pendingEmail && (
          <div className="grid gap-2 rounded-lg bg-muted p-4 md:col-span-2">
            <p className="text-sm wrap-anywhere">{t("email_waiting", { email: pendingEmail })}</p>
            <div className="flex flex-wrap items-center gap-2">
              <SendAgain to={pendingEmail} action={resendEmailChange} />
              <ActionButton variant="ghost" label={t("email_cancel")} action={cancelEmailChange} onDone={() => setSaved(null)} message={t("email_cancelled")} />
            </div>
          </div>
        )}
      </Group>
      <Group title={t("where_you_live")}>
        <div className="md:col-span-2">{text("address", { autoComplete: "street-address" })}</div>
        <div className="md:col-span-2"><RegionFields country={country} countryProps={register("country")} regionProps={register("subdivision")} error={errors.subdivision} /></div>
      </Group>
      <Group title={t("preferences")}>
        <div className="md:col-span-2">
          <Field id="timezone" label={t("timezone")} hint={t("timezone_hint")}>
            <NativeSelect {...aria("timezone")} {...register("timezone")}>{timezones.map((z) => <option key={z} value={z}>{z.replaceAll("_", " ")}</option>)}</NativeSelect>
          </Field>
        </div>
        <Field id="weight_unit" label={t("units")}>
          <NativeSelect {...aria("weight_unit")} {...register("weight_unit")}><option value="lb">{t("pounds")}</option><option value="kg">{t("kilograms")}</option></NativeSelect>
        </Field>
        <Field id="locale" label={t("language")}>
          <NativeSelect {...aria("locale")} {...register("locale")}>{LOCALES.map((l) => <option key={l} value={l}>{t(`language_${l}`)}</option>)}</NativeSelect>
        </Field>
      </Group>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <ActionError error={error} />
        <Button type="submit" disabled={pending} className="max-md:w-full">{pending ? t("saving") : t("save")}</Button>
        <p role="status" className="text-sm text-muted-foreground">{!pending && (unsaved ? t("unsaved") : saved && t(saved))}</p>
      </div>
    </form>
  );
}

/** Fields that belong together: the name on the left, the fields in two columns. */
const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <fieldset className="grid min-w-0 gap-x-12 gap-y-4 border-b pb-8 xl:grid-cols-[11rem_minmax(0,1fr)]">
    <legend className="contents"><span className="text-lg leading-6 font-semibold">{title}</span></legend>
    <div className="grid min-w-0 items-start gap-6 md:grid-cols-2">{children}</div>
  </fieldset>
);

/** Saves on every tap. */
export function NotifyTable({ initial }: { initial: NotifyMatrix }) {
  const t = useTranslations("owner.settings");
  const { run, error } = useRun();
  const [matrix, change] = useOptimistic(initial, (_, next: NotifyMatrix) => next);
  return (
    <>
      <div className="overflow-hidden rounded-3xl bg-card">
        <table className="w-full table-fixed">
          <caption className="sr-only">{t("notify")}</caption>
          <thead>
            <tr className="border-b text-sm text-muted-foreground">
              <th scope="col" className="w-2/5 px-4 py-3 text-left md:px-8 font-medium">{t("tell_me_about")}</th>
              {NOTIFY_CHANNELS.map((c) => <th key={c} scope="col" className="py-2 font-medium">{t(`channel_${c}`)}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y">
            {NOTIFY_TYPES.map((type) => (
              <tr key={type}>
                <th scope="row" className="px-4 py-1 text-left md:px-8 font-medium">{t(`type_${type}`)}</th>
                {NOTIFY_CHANNELS.map((c) => (
                  <td key={c} className="text-center">
                    <label className="grid min-h-12 cursor-pointer place-items-center">
                      <span className="sr-only">{t("type_by_channel", { type: t(`type_${type}`), channel: t(`channel_${c}`) })}</span>
                      <Checkbox
                        checked={matrix[type][c]}
                        onChange={(e) => {
                          const next = { ...matrix, [type]: { ...matrix[type], [c]: e.target.checked } };
                          startTransition(() => { change(next); run(() => savePreferences(next)); });
                        }}
                      />
                    </label>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <NotifyMe inSettings />
      <ActionError error={error} />
    </>
  );
}

function Switch({ id, on, label, note, disabled, onClick, children }: { id: string; on: boolean; label: string; note: string; disabled?: boolean; onClick: () => void; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div><p id={id} className="font-medium">{label}</p><p id={`${id}-note`} className="text-sm text-muted-foreground">{note}</p>{children}</div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby={id}
        aria-describedby={`${id}-note`}
        disabled={disabled}
        onClick={onClick}
        className={cn("relative h-7 w-12 shrink-0 rounded-full outline-offset-2 outline-ring before:absolute before:-inset-2 focus-visible:outline-2", on ? "bg-primary" : "bg-input")}
      >
        <span className={cn("absolute top-1 left-1 size-5 rounded-full bg-card transition-transform duration-200 ease-out", on && "translate-x-5")} />
      </button>
    </div>
  );
}

export function GoogleSwitch({ on }: { on: boolean }) {
  const t = useTranslations("owner.settings");
  const { run, pending, error } = useRun();
  return <Switch id="google" on={on} label={t("google")} note={t("google_note")} disabled={pending} onClick={() => run(() => setAccountOption("google_linked", !on))}><ActionError error={error} /></Switch>;
}

/** Turns on only after a code from the app has been accepted, and off after a question. */
export function TwoFactorSwitch({ on }: { on: boolean }) {
  const t = useTranslations("owner.settings");
  const common = useTranslations("shared.common");
  const { run, pending, error } = useRun();
  const [setup, setSetup] = useState<{ key: string; uri: string } | null>(null);
  const [turningOff, setTurningOff] = useState(false);
  const [code, setCode] = useState("");
  const valid = /^\d{6}$/.test(code);
  return (
    <>
      <Switch id="two_factor" on={on} label={t("two_factor")} note={t("two_factor_note")} disabled={pending} onClick={() => (on ? setTurningOff(true) : run(startTwoFactor, (data) => { setCode(""); setSetup(data); }))}>
        {!setup && !turningOff && <ActionError error={error} />}
      </Switch>
      <Dialog open={setup !== null} onOpenChange={(open) => !open && setSetup(null)}>
        <DialogContent title={t("two_factor_title")}>
          {setup && (
            <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (valid) run(() => confirmTwoFactor(code), () => setSetup(null), t("two_factor_on")); }}>
              <p>{t("two_factor_scan")}</p>
              <QrCode value={setup.uri} label={t("two_factor_qr")} />
              <p className="text-sm text-muted-foreground">{t("two_factor_key")} <span className="font-mono break-all text-foreground">{setup.key}</span></p>
              <Field id="code" label={t("two_factor_code")}><Input {...aria("code")} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} /></Field>
              <ActionError error={error} />
              <Button type="submit" className="sm:justify-self-start" disabled={!valid || pending}>{t("two_factor_confirm")}</Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={turningOff} onOpenChange={setTurningOff}>
        <DialogContent title={t("two_factor_off_title")} description={t("two_factor_off_body")}>
          <ActionError error={error} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setTurningOff(false)}>{common("go_back")}</Button>
            <Button variant="destructive" disabled={pending} onClick={() => run(() => setAccountOption("two_factor", false), () => setTurningOff(false), t("two_factor_is_off"))}>
              <TriangleAlert aria-hidden strokeWidth={1.5} />
              {t("two_factor_off")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Gives back what "Take back" or skipping the question in onboarding took away. */
export function ShareRecords({ id, name }: { id: string; name: string }) {
  const t = useTranslations("owner.settings");
  return <ActionButton label={<>{t("share")}<span className="sr-only"> {name}</span></>} action={() => shareRecords(id)} />;
}

/** `pets` are the names of the pets this clinic looks after, `moveTo` the clinic they go to when only one is left. */
export function UnlinkClinic({ id, name, pets, moveTo }: { id: string; name: string; pets: string[]; moveTo?: string }) {
  const t = useTranslations("owner.settings");
  const f = useFormatter();
  const effect = pets.length > 0 && t(moveTo ? "unlink_moves" : "unlink_leaves", { pets: f.list(pets), clinic: moveTo ?? "" });
  return <ConfirmButton label={<>{t("unlink")}<span className="sr-only"> {name}</span></>} title={t("unlink_title", { name })} body={<>{t("unlink_body")} {effect}</>} confirm={t("unlink")} action={() => unlinkClinic(id)} />;
}

export function RevokeConsent({ id }: { id: string }) {
  const t = useTranslations("owner.settings");
  return <ConfirmButton label={t("take_back")} title={t("take_back_title")} body={t("take_back_body")} confirm={t("take_back")} action={() => revokeConsent(id)} />;
}

export function SignOutEverywhere() {
  const t = useTranslations("owner.settings");
  return <ConfirmButton className="justify-self-start" label={t("sign_out_all")} title={t("sign_out_all_title")} body={t("sign_out_all_body")} confirm={t("sign_out_all")} action={async () => {
    const result = await signOutEverywhere();
    if (result.ok) await leave();
    return result;
  }} />;
}

export function DownloadData() {
  const t = useTranslations("owner.settings");
  return (
    <div className="grid content-start justify-items-start gap-4">
      <p>{t("download_note")}</p>
      <ActionButton label={t("download")} action={exportMyData} onDone={({ json }) => {
        const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
        Object.assign(document.createElement("a"), { href: url, download: "my-data.json" }).click();
        URL.revokeObjectURL(url);
      }} />
    </div>
  );
}

export function DeleteAccount({ coOwner, visits, tz }: { coOwner: boolean; visits: Pick<VisitRow, "id" | "service_name" | "pet_name" | "starts_at">[]; tz: string }) {
  const t = useTranslations("owner.settings");
  const visit = useTranslations("owner.visits");
  return (
    <div className="grid content-start justify-items-start gap-4">
      <p>{t("delete_note")}</p>
      <ConfirmButton
        variant="destructive"
        label={t("delete")}
        title={t("delete_title")}
        body={
          <>
            {t(coOwner ? "delete_body_co_owner" : "delete_body")}
            {visits.length > 0 && <span className="mt-4 block text-foreground">{t("delete_visits")}</span>}
            {visits.map((v) => <span key={v.id} className="mt-2 block text-foreground">{visit("row", { service: v.service_name, pet: v.pet_name })}, <When at={v.starts_at} tz={tz} as="full" /></span>)}
          </>
        }
        confirm={t("delete_confirm")}
        action={deleteAccount}
      />
    </div>
  );
}
