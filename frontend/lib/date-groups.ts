export type DateGroupKey = 'today' | 'yesterday' | 'last7' | 'last30' | 'older';

export const DATE_GROUP_LABELS: Record<DateGroupKey, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  last7: 'Last 7 Days',
  last30: 'Last 30 Days',
  older: 'Older',
};

const DAY = 86_400_000;

function startOfDay(timestamp: number) {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

export function getDateGroup(timestamp: number, now = Date.now()): DateGroupKey {
  const today = startOfDay(now);
  if (timestamp >= today) return 'today';
  if (timestamp >= today - DAY) return 'yesterday';
  if (timestamp >= today - 7 * DAY) return 'last7';
  if (timestamp >= today - 30 * DAY) return 'last30';
  return 'older';
}

/** Groups items (already sorted newest-first) into ordered date buckets, skipping empty ones. */
export function groupByDate<T>(items: T[], getTimestamp: (item: T) => number, now = Date.now()) {
  const order: DateGroupKey[] = ['today', 'yesterday', 'last7', 'last30', 'older'];
  const buckets = new Map<DateGroupKey, T[]>();
  for (const item of items) {
    const key = getDateGroup(getTimestamp(item), now);
    const bucket = buckets.get(key);
    if (bucket) bucket.push(item);
    else buckets.set(key, [item]);
  }
  return order
    .filter((key) => buckets.has(key))
    .map((key) => ({ key, label: DATE_GROUP_LABELS[key], items: buckets.get(key)! }));
}
