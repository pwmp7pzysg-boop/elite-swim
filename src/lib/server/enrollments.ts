import { randomInt } from "node:crypto";
import {
  GROUPS,
  PERIODS,
  SHIFTS,
  baseTaken,
  classTimes,
  firstClassDate,
  groupForGrade,
  slotExists,
  slotKey,
  type ClassSlot,
} from "@/lib/catalog";
import { quote } from "@/lib/pricing";
import { cardSchema, enrollmentSchema, fieldErrors } from "@/lib/validation";
import { holdsSpots, withDb, type Enrollment } from "./store";

type Db = { enrollments: Enrollment[] };

function takenFromBookings(db: Db, now = Date.now()) {
  const counts: Record<string, number> = {};
  for (const e of db.enrollments) {
    if (!holdsSpots(e, now)) continue;
    for (const c of e.children) {
      const key = slotKey(e.seasonId, e.periodId, e.shiftId, c.groupId);
      counts[key] = (counts[key] ?? 0) + 1;
    }
  }
  return counts;
}

function slotsFor(db: Db, seasonId: string, periodId: string, shiftId: string): ClassSlot[] {
  if (!slotExists(seasonId, periodId, shiftId)) return [];
  const booked = takenFromBookings(db);
  return GROUPS.map((g) => {
    const key = slotKey(seasonId, periodId, shiftId, g.id);
    const taken = Math.min(g.cap, baseTaken(key, g.cap) + (booked[key] ?? 0));
    return { ...g, ...classTimes(shiftId, g), spots: g.cap - taken };
  });
}

export function getClasses(seasonId: string, periodId: string, shiftId: string) {
  return withDb((db) => slotsFor(db, seasonId, periodId, shiftId));
}

/** Every day/time combination of a season with its groups, for "other times" suggestions and the staff view. */
export function getSeasonTimetable(seasonId: string) {
  return withDb((db) =>
    PERIODS.flatMap((p) =>
      SHIFTS.filter((s) => slotExists(seasonId, p.id, s.id)).map((s) => ({
        periodId: p.id,
        shiftId: s.id,
        groups: slotsFor(db, seasonId, p.id, s.id),
      })),
    ),
  );
}

export type CreateResult =
  | { ok: true; enrollment: Enrollment }
  | { ok: false; errors: Record<string, string> };

export async function createEnrollment(input: unknown): Promise<CreateResult> {
  const parsed = enrollmentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: fieldErrors(parsed.error) };
  const b = parsed.data;

  return withDb((db) => {
    // Capacity is checked inside the queue, so the last spot can only go once.
    const slots = slotsFor(db, b.seasonId, b.periodId, b.shiftId);
    const need: Record<string, number> = {};
    const errors: Record<string, string> = {};
    b.children.forEach((c, i) => {
      const group = groupForGrade(c.grade)!;
      need[group.id] = (need[group.id] ?? 0) + 1;
      const slot = slots.find((s) => s.id === group.id);
      if (!slot) errors[`children.${i}.group`] = "There are no lessons at this time.";
      else if (need[group.id] > slot.spots)
        errors[`children.${i}.group`] =
          slot.spots === 0 ? `${group.name} is full at this time.` : `Only ${slot.spots} spot${slot.spots === 1 ? "" : "s"} left in ${group.name}.`;
    });
    if (Object.keys(errors).length) return { ok: false as const, errors };

    const q = quote(b.seasonId, b.children.length); // the price is set here, never by the browser
    let id: string;
    do id = `EL-${randomInt(10000, 99999)}`;
    while (db.enrollments.some((e) => e.id === id));

    const enrollment: Enrollment = {
      id,
      status: "held",
      createdAt: new Date().toISOString(),
      seasonId: b.seasonId,
      periodId: b.periodId,
      shiftId: b.shiftId,
      parent: { name: b.parent.name, mobile: b.parent.mobile, email: b.parent.email },
      children: b.children.map((c) => {
        const group = groupForGrade(c.grade)!;
        return { name: c.name, grade: c.grade, groupId: group.id, ...classTimes(b.shiftId, group), school: c.school, health: c.health };
      }),
      ...q,
      firstClass: firstClassDate(b.seasonId, b.periodId)!,
    };
    db.enrollments.push(enrollment);
    return { ok: true as const, enrollment };
  }, true);
}

export function releaseEnrollment(id: string) {
  return withDb((db) => {
    const e = db.enrollments.find((x) => x.id === id);
    if (e && e.status === "held") e.status = "released";
    return { ok: true };
  }, true);
}

export type PayResult =
  | { ok: true; enrollment: Enrollment }
  | { ok: false; code: "invalid"; errors: Record<string, string> }
  | { ok: false; code: "declined" | "expired" | "not_found"; message: string };

// Demo card processor. Replace with Stripe, Tap or KNET when the club goes live.
const DECLINED_TEST_CARD = "4000000000000002";

export async function payEnrollment(id: string, input: unknown): Promise<PayResult> {
  const parsed = cardSchema().safeParse(input);
  if (!parsed.success) return { ok: false, code: "invalid", errors: fieldErrors(parsed.error) };
  const card = parsed.data;

  return withDb((db): PayResult => {
    const e = db.enrollments.find((x) => x.id === id);
    if (!e) return { ok: false, code: "not_found", message: "We couldn’t find this booking. Start again from the seasons page." };
    if (e.status === "paid") return { ok: true, enrollment: e }; // tapping Pay twice never charges twice
    if (!holdsSpots(e)) {
      e.status = "released";
      return { ok: false, code: "expired", message: "Your held spots ran out after 10 minutes. Go back one step to hold them again." };
    }
    if (card.number === DECLINED_TEST_CARD)
      return { ok: false, code: "declined", message: "Your bank declined this card. No money was taken. Try another card, or call your bank." };
    e.status = "paid";
    e.paidAt = new Date().toISOString();
    e.cardLast4 = card.number.slice(-4);
    return { ok: true, enrollment: e };
  }, true);
}

export function getEnrollment(id: string) {
  return withDb((db) => db.enrollments.find((e) => e.id === id) ?? null);
}

export function listEnrollments() {
  return withDb((db) => [...db.enrollments].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
}
