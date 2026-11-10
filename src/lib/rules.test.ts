import { test } from "node:test";
import assert from "node:assert/strict";
import { availableQuantity, occupancyOf, peakDemand } from "./availability";
import { dayCount } from "./dates";
import { lateDays, loanCosts, rentalQuote } from "./pricing";
import { period, plural } from "./format";

const bike = { id: "b", type: "bike" as const, quantity: 1, active: true };
const tent = { id: "t", type: "event" as const, quantity: 3, active: true };

test("a bike booked on overlapping days is not available", () => {
  const occ = [{ itemId: "b", startDay: "2026-11-12", endDay: "2026-11-15", quantity: 1 }];
  assert.equal(availableQuantity(bike, occ, [], "2026-11-15", "2026-11-16"), 0);
  assert.equal(availableQuantity(bike, occ, [], "2026-11-16", "2026-11-17"), 1);
  assert.equal(availableQuantity(bike, occ, [], "2026-11-10", "2026-11-11"), 1);
});

test("event stock counts the peak day, not the sum over the period", () => {
  const occ = [
    { itemId: "t", startDay: "2026-11-10", endDay: "2026-11-11", quantity: 2 },
    { itemId: "t", startDay: "2026-11-13", endDay: "2026-11-14", quantity: 2 },
  ];
  assert.equal(peakDemand(occ, "t", "2026-11-10", "2026-11-14"), 2);
  assert.equal(availableQuantity(tent, occ, [], "2026-11-10", "2026-11-14"), 1);
});

test("blocks and inactive items make an item unavailable", () => {
  assert.equal(availableQuantity(bike, [], [{ itemId: "b", startDay: "2026-11-20", endDay: "2026-11-20" }], "2026-11-19", "2026-11-21"), 0);
  assert.equal(availableQuantity({ ...bike, active: false }, [], [], "2026-11-19", "2026-11-21"), 0);
});

test("an overdue loan keeps the item until it is returned", () => {
  const o = occupancyOf({ itemId: "b", startDay: "2026-11-01", endDay: "2026-11-03", quantity: 1, status: "out" }, "2026-11-10");
  assert.equal(availableQuantity(bike, [o!], [], "2026-11-30", "2026-11-30"), 0);
  const r = occupancyOf({ itemId: "b", startDay: "2026-11-01", endDay: "2026-11-03", quantity: 1, status: "returned", returnedDay: "2026-11-05" }, "2026-11-10");
  assert.equal(r!.endDay, "2026-11-05");
  assert.equal(occupancyOf({ itemId: "b", startDay: "2026-11-01", endDay: "2026-11-03", quantity: 1, status: "cancelled" }, "2026-11-10"), null);
});

test("first three days are free, then 20 € per bike per day", () => {
  assert.deepEqual(rentalQuote(3, 2), { chargedDays: 0, cents: 0 });
  assert.deepEqual(rentalQuote(5, 2), { chargedDays: 2, cents: 8000 });
  assert.equal(dayCount("2026-11-12", "2026-11-15"), 4);
});

test("late days count started days after the end day", () => {
  assert.equal(lateDays({ status: "out", endDay: "2026-11-09" }, "2026-11-10"), 1);
  assert.equal(lateDays({ status: "out", endDay: "2026-11-10" }, "2026-11-10"), 0);
  assert.equal(lateDays({ status: "returned", endDay: "2026-11-09", returnedDay: "2026-11-12" }), 3);
  const costs = loanCosts({ status: "out", endDay: "2026-11-08", quantity: 2, penaltyRateCents: 2000, rentalFeeCents: 2000, cleaningFeeCents: 0, shippingFeeCents: null, serviceFeeCents: 0 }, "2026-11-10");
  assert.equal(costs.late, 8000);
  assert.equal(costs.total, 10000);
});

test("Slovenian plurals and periods without dashes", () => {
  assert.deepEqual([1, 2, 3, 5, 101, 102].map((n) => plural(n, "a", "b", "c", "d")), ["a", "b", "c", "d", "a", "b"]);
  assert.ok(!period("2026-11-12", "2026-11-15").includes("–"));
});
