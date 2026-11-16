import { TIME_ZONE, weekday } from "./dates";

const eur = new Intl.NumberFormat("sl-SI", { style: "currency", currency: "EUR" });
export const money = (cents: number) => eur.format(cents / 100);

const short = new Intl.DateTimeFormat("sl-SI", { day: "numeric", month: "numeric", timeZone: "UTC" });
const long = new Intl.DateTimeFormat("sl-SI", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const stamp = new Intl.DateTimeFormat("sl-SI", { day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE });

const asDate = (day: string) => new Date(`${day}T12:00:00Z`);
/** "14. 11." */
export const dayShort = (day: string) => short.format(asDate(day));
/** "14. november 2026" */
export const dayLong = (day: string) => long.format(asDate(day));
export const dateTime = (at: Date | string) => stamp.format(new Date(at));

/** "14. 11. do 16. 11. 2026" or a single day. Brand voice avoids dashes. */
export function period(from: string, to: string) {
  if (from === to) return dayLong(from);
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  return `${sameYear ? dayShort(from) : dayLong(from)} do ${dayLong(to)}`;
}

/** Slovenian plural forms: 1, 2, 3–4, 5+ (by last two digits). */
export function plural(n: number, one: string, two: string, few: string, many: string) {
  const m = Math.abs(n) % 100;
  return m === 1 ? one : m === 2 ? two : m === 3 || m === 4 ? few : many;
}
export const days = (n: number) => `${n} ${plural(n, "dan", "dneva", "dnevi", "dni")}`;
export const pieces = (n: number) => `${n} ${plural(n, "kos", "kosa", "kosi", "kosov")}`;
export const bikes = (n: number) => `${n} ${plural(n, "kolo", "kolesi", "kolesa", "koles")}`;

/** "19. 11. do 23. 11." for cards and lists. */
export const shortPeriod = (from: string, to: string) => (from === to ? dayShort(from) : `${dayShort(from)} do ${dayShort(to)}`);

const WEEKDAYS = ["pon", "tor", "sre", "čet", "pet", "sob", "ned"];
const MONTHS = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "avg", "sep", "okt", "nov", "dec"];
/** "čet, 19. nov" */
export const dayWeek = (day: string) => `${WEEKDAYS[weekday(day)]}, ${Number(day.slice(8))}. ${MONTHS[Number(day.slice(5, 7)) - 1]}`;
/** "čet, 19. nov do pon, 23. nov" for the checkout, where the weekday matters for pick-up. */
export const weekPeriod = (from: string, to: string) => (from === to ? dayWeek(from) : `${dayWeek(from)} do ${dayWeek(to)}`);
export const items = (n: number) => `${n} ${plural(n, "artikel", "artikla", "artikli", "artiklov")}`;
