/** The dealer's selection, kept in the browser between the two catalogs and the checkout. */
export type CartLine = { key: string; itemId: string; quantity: number; startDay: string; endDay: string };
export type Cart = { lines: CartLine[]; last?: { startDay: string; endDay: string } };

const STORE = "plc-izbor-2";

export function readCart(): Cart {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE) || "{}") as Partial<Cart>;
    return { lines: Array.isArray(raw.lines) ? raw.lines : [], last: raw.last };
  } catch {
    return { lines: [] };
  }
}

export function writeCart(cart: Cart) {
  try { localStorage.setItem(STORE, JSON.stringify(cart)); } catch { /* private mode: the cart lives in memory only */ }
}

/** After a confirmed booking: drop the lines, keep the last range as the next default. */
export function clearCartLines() {
  writeCart({ ...readCart(), lines: [] });
}

export const cartQuery = (lines: CartLine[]) => lines.map((l) => `${l.itemId}:${l.quantity}:${l.startDay}:${l.endDay}`).join(",");
