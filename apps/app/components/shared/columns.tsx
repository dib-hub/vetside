import type { ComponentProps } from "react";
import { cn } from "cn";

/** Side by side on a wide screen, one after the other on a phone. `lead` makes the first of two columns wider, `three` puts the third under the first until there is room for three. */
export function Columns({ lead, three, className, ...props }: ComponentProps<"div"> & { lead?: boolean; three?: boolean }) {
  return (
    <div
      className={cn(
        "grid grid-cols-[minmax(0,1fr)] gap-6 empty:hidden lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none lg:items-start lg:gap-16",
        lead && "lg:grid-flow-row lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]",
        three && "lg:grid-flow-row lg:grid-cols-[repeat(auto-fit,minmax(24rem,1fr))] lg:max-xl:grid-rows-[auto_1fr] lg:max-xl:*:nth-2:row-span-2",
        className,
      )}
      {...props}
    />
  );
}

/** What stays together in one column. Takes no room when it is empty. */
export const Column = ({ className, ...props }: ComponentProps<"div">) => <div className={cn("grid grid-cols-[minmax(0,1fr)] content-start gap-8 empty:hidden", className)} {...props} />;

/** As many equal cards in a row as fit. */
export const CardGrid = ({ className, ...props }: ComponentProps<"div">) => <div className={cn("grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[repeat(auto-fit,minmax(24rem,1fr))] lg:items-start", className)} {...props} />;
