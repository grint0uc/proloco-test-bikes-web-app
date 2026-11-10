import { addDays } from "./dates";

export type StockItem = { id: string; type: "bike" | "event"; quantity: number; active: boolean; deletedAt?: Date | string | null };
export type Occupancy = { itemId: string; startDay: string; endDay: string; quantity: number };
export type BlockRange = { itemId: string; startDay: string; endDay: string };

const OPEN_END = "9999-12-31";

/**
 * Days a loan keeps an item away. A loan that is out past its end day stays out
 * until it is returned; a late return occupies the item up to the return day.
 */
export function occupancyOf(loan: { itemId: string; startDay: string; endDay: string; quantity: number; status: string; returnedDay?: string | null }, today: string): Occupancy | null {
  if (loan.status === "cancelled") return null;
  let endDay = loan.endDay;
  if (loan.status === "out" && loan.endDay < today) endDay = OPEN_END;
  if (loan.status === "returned" && loan.returnedDay && loan.returnedDay > endDay) endDay = loan.returnedDay;
  return { itemId: loan.itemId, startDay: loan.startDay, endDay, quantity: loan.quantity };
}

export const stockOf = (item: Pick<StockItem, "type" | "quantity">) => (item.type === "bike" ? 1 : Math.max(0, item.quantity));

/** Highest simultaneous demand on any day in [from, to]. Demand only rises where a loan starts. */
export function peakDemand(occupancy: Occupancy[], itemId: string, from: string, to: string) {
  const rows = occupancy.filter((o) => o.itemId === itemId && o.startDay <= to && o.endDay >= from);
  const points = [from, ...rows.map((o) => (o.startDay > from ? o.startDay : from))];
  let peak = 0;
  for (const p of points) {
    const n = rows.reduce((sum, o) => sum + (o.startDay <= p && o.endDay >= p ? o.quantity : 0), 0);
    if (n > peak) peak = n;
  }
  return peak;
}

export function isBlocked(blocks: BlockRange[], itemId: string, from: string, to: string) {
  return blocks.some((b) => b.itemId === itemId && b.startDay <= to && b.endDay >= from);
}

export function availableQuantity(item: StockItem, occupancy: Occupancy[], blocks: BlockRange[], from: string, to: string) {
  if (!item.active || item.deletedAt || to < from) return 0;
  if (isBlocked(blocks, item.id, from, to)) return 0;
  return Math.max(0, stockOf(item) - peakDemand(occupancy, item.id, from, to));
}

/** Per-day free quantity for `days` days starting at `from`. */
export function dailyFree(item: StockItem, occupancy: Occupancy[], blocks: BlockRange[], from: string, days: number) {
  return Array.from({ length: days }, (_, i) => {
    const day = addDays(from, i);
    return { day, free: availableQuantity(item, occupancy, blocks, day, day) };
  });
}
