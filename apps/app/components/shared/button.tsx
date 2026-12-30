import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

export const buttonVariants = cva(
  "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-transparent px-4 text-base font-semibold tracking-[-0.01em] whitespace-nowrap select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default: "key-lamp min-h-12 pr-7 pl-5 bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-hover",
        outline: "border-input text-foreground hover:border-primary hover:text-primary active:border-primary active:text-primary",
        ghost: "text-foreground hover:bg-muted active:bg-muted",
        destructive: "border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground active:bg-destructive active:text-destructive-foreground",
        inverse: "border-inverse-foreground/60 text-inverse-foreground outline-inverse-foreground hover:bg-inverse-foreground/10 active:bg-inverse-foreground/10 focus-visible:outline-inverse-foreground",
        light: "min-h-14 bg-highlight px-8 text-lg text-highlight-foreground outline-inverse-foreground hover:bg-highlight/90 active:bg-highlight/90 focus-visible:outline-inverse-foreground",
        link: "text-primary underline decoration-1 underline-offset-4 hover:decoration-2 hover:text-primary-hover active:text-primary-hover",
      },
      size: { default: "", icon: "px-0", flush: "px-0" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

/** A plain button unless told otherwise. The browser's own default would submit the form around it. */
export function Button({ className, variant, size, type = "button", ...props }: ComponentProps<"button"> & VariantProps<typeof buttonVariants>) {
  return <button data-slot="button" type={type} className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}
