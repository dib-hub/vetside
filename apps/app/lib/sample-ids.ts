// Fixed ids for the sample data, so links and tests can point at the same rows every time.
export const sampleId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const PET = { olive: sampleId(1), juniper: sampleId(2), biscuit: sampleId(3) };
export const CLINIC = { harbor: sampleId(11), saguaro: sampleId(12), mission: sampleId(13) };
export const VISIT = { today: sampleId(21), nextWeek: sampleId(22), completed: sampleId(23), cancelled: sampleId(24), unpaid: sampleId(25), lastYear: sampleId(26), owed: sampleId(27), missed: sampleId(28), expired: sampleId(29), unclosed: sampleId(30), held: sampleId(221) };
export const ESTIMATE = sampleId(31);
export const OLD_ESTIMATE = sampleId(32);
export const THREAD = { today: sampleId(41), diet: sampleId(42) };
