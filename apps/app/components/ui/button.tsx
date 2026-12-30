import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-semibold tracking-[-0.01em] whitespace-nowrap transition-colors duration-150 ease-out outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:bg-muted disabled:text-muted-foreground [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "key-lamp bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-hover",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90 active:bg-destructive/90",
        outline: "border border-input bg-card text-card-foreground hover:bg-accent hover:text-accent-foreground active:border-ring",
      },
      size: {
        default: "h-11 px-4",
        icon: "size-11",
      },
    },
    // The words stay centred on the key beside the lamp.
    compoundVariants: [{ variant: "default", size: "default", className: "pr-6" }],
    defaultVariants: { variant: "default", size: "default" },
  },
);

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
