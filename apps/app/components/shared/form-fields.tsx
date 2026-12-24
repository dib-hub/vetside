import { CircleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";

const CONTROL =
  "w-full rounded-md border border-input bg-card px-3 text-base text-card-foreground tabular-nums outline-none hover:border-ring active:border-ring focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive [&::-webkit-search-cancel-button]:hidden";

type FieldProps = { label: string; hint?: string; error?: string; isOptional?: boolean };

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(CONTROL, "h-11", className)} {...props} />;
}

export function FieldError({ id, children }: { id?: string; children: React.ReactNode }) {
  return (
    <p id={id} role="alert" className="flex gap-2 text-sm text-destructive">
      <CircleAlertIcon aria-hidden strokeWidth={1.5} className="mt-0.5 size-4 shrink-0" />
      {children}
    </p>
  );
}

function Field({
  label,
  hint,
  error,
  isOptional,
  children,
}: FieldProps & {
  children: (control: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => React.ReactNode;
}) {
  const t = useTranslations("common");
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {isOptional && <span className="font-normal text-muted-foreground"> {t("optional")}</span>}
      </label>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy || undefined })}
      {hint && (
        <p id={`${id}-hint`} className="text-sm wrap-break-word text-muted-foreground">
          {hint}
        </p>
      )}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  );
}

export function TextField({ label, hint, error, isOptional, ...props }: React.ComponentProps<"input"> & FieldProps) {
  return (
    <Field label={label} hint={hint} error={error} isOptional={isOptional}>
      {(control) => <Input {...control} {...props} />}
    </Field>
  );
}

export function TextareaField({
  label,
  hint,
  error,
  isOptional,
  className,
  ...props
}: React.ComponentProps<"textarea"> & FieldProps) {
  return (
    <Field label={label} hint={hint} error={error} isOptional={isOptional}>
      {(control) => <textarea {...control} className={cn(CONTROL, "py-2", className)} {...props} />}
    </Field>
  );
}

export function SelectField({ label, hint, error, isOptional, ...props }: React.ComponentProps<"select"> & FieldProps) {
  return (
    <Field label={label} hint={hint} error={error} isOptional={isOptional}>
      {(control) => <NativeSelect {...control} className="text-base aria-invalid:border-destructive" {...props} />}
    </Field>
  );
}

/** One checkbox or radio button with its label. */
export function ChoiceField({
  label,
  hint,
  className,
  ...props
}: React.ComponentProps<"input"> & { label: string; hint?: string }) {
  return (
    <label
      className={cn(
        "flex min-h-11 gap-3 hover:text-primary active:text-primary-hover",
        hint ? "items-start py-2" : "items-center",
        className,
      )}
    >
      <input
        className={cn(
          "size-5 shrink-0 accent-primary outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50",
          hint && "mt-0.5",
        )}
        {...props}
      />
      <span className="min-w-0 wrap-anywhere">
        {label}
        {hint && <span className="block text-sm text-muted-foreground">{hint}</span>}
      </span>
    </label>
  );
}

export function FieldGroup({
  legend,
  hint,
  className,
  children,
}: {
  legend: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <fieldset aria-describedby={hint ? id : undefined} className="min-w-0">
      <legend className="text-sm font-medium">{legend}</legend>
      {hint && (
        <p id={id} className="mt-1 max-w-prose text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      <div className={cn("mt-2", className)}>{children}</div>
    </fieldset>
  );
}
