import { useFormatter } from "next-intl";

/** Writes cents as money, such as "$65.00". */
export function useMoney() {
  const format = useFormatter();
  return (cents: number, currency: string) => format.number(cents / 100, { style: "currency", currency });
}
