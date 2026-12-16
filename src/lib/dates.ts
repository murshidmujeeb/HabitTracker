// Days are stored as 'YYYY-MM-DD' strings in the user's local time.
// Strings in this format sort and compare correctly with < and >.
export type DayKey = string;

const pad = (n: number) => String(n).padStart(2, '0');

export const toDayKey = (d: Date): DayKey =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const fromDayKey = (key: DayKey): Date => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const todayKey = (): DayKey => toDayKey(new Date());

export const addDays = (key: DayKey, delta: number): DayKey => {
  const d = fromDayKey(key);
  d.setDate(d.getDate() + delta);
  return toDayKey(d);
};

/** Whole days from `from` to `to` (positive when `to` is later). Safe across daylight-saving changes. */
export const daysBetween = (from: DayKey, to: DayKey): number =>
  Math.round((fromDayKey(to).getTime() - fromDayKey(from).getTime()) / 86_400_000);

/** Monday of the week that contains `key`. */
export const startOfWeek = (key: DayKey): DayKey => {
  const mondayBased = (fromDayKey(key).getDay() + 6) % 7;
  return addDays(key, -mondayBased);
};

export const weekOf = (key: DayKey): DayKey[] => {
  const monday = startOfWeek(key);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
};

export const startOfMonth = (key: DayKey): DayKey => `${key.slice(0, 8)}01`;

export const addMonths = (key: DayKey, delta: number): DayKey => {
  const d = fromDayKey(startOfMonth(key));
  d.setMonth(d.getMonth() + delta);
  return toDayKey(d);
};

/** Calendar cells for a month, weeks starting Monday; `null` pads the first week. */
export const monthGrid = (monthKey: DayKey): (DayKey | null)[] => {
  const first = startOfMonth(monthKey);
  const lead = daysBetween(startOfWeek(first), first);
  const count = daysBetween(first, addMonths(first, 1));
  return [
    ...Array<null>(lead).fill(null),
    ...Array.from({ length: count }, (_, i) => addDays(first, i)),
  ];
};

export const formatDay = (key: DayKey, options: Intl.DateTimeFormatOptions): string =>
  fromDayKey(key).toLocaleDateString(undefined, options);

/** "Today", "Yesterday", or the weekday name. */
export const relativeDayName = (key: DayKey, today: DayKey): string => {
  const diff = daysBetween(key, today);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff === -1) return 'Tomorrow';
  return formatDay(key, { weekday: 'long' });
};
