export interface DayGroup<T> {
  key: string;
  label: string;
  items: T[];
}

const TBD_KEY = "tbd";

export function groupByDay<T extends { beginAt: string | null }>(
  items: T[],
  locale: string,
  tbdLabel: string
): DayGroup<T>[] {
  const groups = new Map<string, DayGroup<T>>();
  for (const item of items) {
    const date = item.beginAt ? new Date(item.beginAt) : null;
    const key = date ? date.toDateString() : TBD_KEY;
    let group = groups.get(key);
    if (!group) {
      const label = date
        ? date.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })
        : tbdLabel;
      group = { key, label, items: [] };
      groups.set(key, group);
    }
    group.items.push(item);
  }
  return [...groups.values()];
}
