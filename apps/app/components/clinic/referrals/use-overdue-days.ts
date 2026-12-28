import { useTabList } from "../tab-data";

/** The number of days without news after which a referral is highlighted, with a change made in this tab. */
export function useOverdueDays(savedDays: number) {
  const [[{ days }], save] = useTabList("referral-settings", [{ id: "overdue", days: savedDays }]);
  return [days, (next: number) => save({ id: "overdue", days: next })] as const;
}
