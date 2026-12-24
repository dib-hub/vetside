import type { ComponentProps } from "react";
import { cn } from "cn";

export const Panel = ({ className, ...props }: ComponentProps<"div">) => <div className={cn("rounded-3xl bg-card p-6 text-card-foreground md:p-8", className)} {...props} />;
