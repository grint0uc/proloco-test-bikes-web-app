type Unit = { id: string; name: string; size: string; code: string };

const LETTERS = ["XXS", "XS", "S", "M", "L", "XL", "XXL"];

/** Letter sizes in order, then frame sizes in centimetres, then anything else. */
export function sizeRank(size: string) {
  const i = LETTERS.indexOf(size.trim().toUpperCase());
  if (i >= 0) return i;
  const n = parseFloat(size);
  return Number.isNaN(n) ? 1000 : 100 + n;
}

export const sortUnits = <T extends Unit>(units: T[]) =>
  [...units].sort((a, b) => sizeRank(a.size) - sizeRank(b.size) || a.size.localeCompare(b.size) || a.code.localeCompare(b.code));

/** Size label per bike: "M", or "M1", "M2" when a model has more than one bike in that size. */
export function unitLabels(units: Unit[]) {
  const labels = new Map<string, string>();
  const bySize = new Map<string, Unit[]>();
  for (const u of units) {
    const key = `${u.name}\u0000${u.size}`;
    bySize.set(key, [...(bySize.get(key) ?? []), u]);
  }
  for (const same of bySize.values()) {
    const sorted = [...same].sort((a, b) => a.code.localeCompare(b.code));
    sorted.forEach((u, i) => labels.set(u.id, sorted.length > 1 ? `${u.size}${i + 1}` : u.size));
  }
  return labels;
}
