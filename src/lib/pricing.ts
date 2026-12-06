import { findSeason } from "./catalog";

/** Family reward: 2 children 10% off, 3 or more 15% off. */
export function discountRate(children: number) {
  if (children >= 3) return 0.15;
  if (children === 2) return 0.1;
  return 0;
}

const round3 = (n: number) => Math.round(n * 1000) / 1000; // KD has 3 decimals (fils)

export type Quote = { unit: number; count: number; subtotal: number; rate: number; discount: number; total: number };

export function quote(seasonId: string, count: number): Quote {
  const season = findSeason(seasonId);
  if (!season) throw new Error(`Unknown season ${seasonId}`);
  const subtotal = season.price * count;
  const rate = discountRate(count);
  const discount = round3(subtotal * rate);
  return { unit: season.price, count, subtotal, rate, discount, total: round3(subtotal - discount) };
}

export function kd(n: number) {
  return "KD " + (Number.isInteger(n) ? String(n) : n.toFixed(3).replace(/0+$/, ""));
}
