import { dayCount, dayKey } from "./dates";

/** Terms shown to dealers and copied onto every reservation. */
export const FREE_TEST_DAYS = 3;
export const RENTAL_RATE_CENTS = 2000;
export const CLEANING_FEE_CENTS = 3000;
export const DAMAGE_NOTICE = "Če se ob vračilu ugotovijo večje poškodbe kolesa, se popravilo lahko dodatno zaračuna in evidentira na delovnem nalogu.";

export function rentalQuote(days: number, bikes = 1) {
  const chargedDays = Math.max(0, days - FREE_TEST_DAYS);
  return { chargedDays, cents: chargedDays * RENTAL_RATE_CENTS * bikes };
}

type CostLoan = {
  status: string; endDay: string; quantity: number; returnedDay?: string | null;
  penaltyRateCents: number; penaltyCents?: number | null; rentalFeeCents: number;
  cleaningFeeCents: number; shippingFeeCents?: number | null; serviceFeeCents: number;
};

/** Started calendar days past the end day, counted until return (or today while still out). */
export function lateDays(loan: Pick<CostLoan, "status" | "endDay" | "returnedDay">, today = dayKey()) {
  if (loan.status !== "out" && loan.status !== "returned") return 0;
  const until = loan.status === "returned" ? loan.returnedDay ?? loan.endDay : today;
  return until > loan.endDay ? dayCount(loan.endDay, until) - 1 : 0;
}

export function loanCosts(loan: CostLoan, today = dayKey()) {
  if (loan.status === "cancelled") return { rental: 0, late: 0, cleaning: 0, shipping: 0, services: 0, total: 0 };
  const late = loan.status === "returned" && loan.penaltyCents != null ? loan.penaltyCents : lateDays(loan, today) * loan.penaltyRateCents * loan.quantity;
  const shipping = loan.shippingFeeCents ?? 0;
  const total = loan.rentalFeeCents + late + loan.cleaningFeeCents + shipping + loan.serviceFeeCents;
  return { rental: loan.rentalFeeCents, late, cleaning: loan.cleaningFeeCents, shipping, services: loan.serviceFeeCents, total };
}

export const lineAmount = (quantity: number, unitPriceCents: number) => Math.round(quantity * unitPriceCents);
