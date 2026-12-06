import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { firstClassDate, slotExists } from "./catalog";
import { discountRate, kd, quote } from "./pricing";
import { cardSchema, childSchema, cleanMobile, enrollmentSchema, fieldErrors, parentSchema } from "./validation";
import { createEnrollment, getClasses, payEnrollment, releaseEnrollment } from "./server/enrollments";

const dir = mkdtempSync(path.join(tmpdir(), "elite-test-"));
let n = 0;
beforeEach(() => {
  process.env.ELITE_DB_PATH = path.join(dir, `db-${++n}.json`);
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const good = {
  seasonId: "winter27",
  periodId: "suntue",
  shiftId: "evening",
  children: [
    { name: "Lina", grade: "G2" },
    { name: "Omar", grade: "G5" },
  ],
  parent: { name: "Sara Ahmad", mobile: "+965 9876 5432" },
};
const okCard = { number: "4242 4242 4242 4242", exp: "08/28", cvc: "123" };

describe("family reward", () => {
  it("gives 0%, 10%, then 15% for 3 or more", () => {
    expect([1, 2, 3, 4, 5].map(discountRate)).toEqual([0, 0.1, 0.15, 0.15, 0.15]);
  });
  it("prices Winter in KD", () => {
    expect(quote("winter27", 2)).toMatchObject({ subtotal: 120, discount: 12, total: 108 });
    expect(quote("winter27", 3)).toMatchObject({ subtotal: 180, discount: 27, total: 153 });
    expect(kd(114.75)).toBe("KD 114.75");
    expect(kd(108)).toBe("KD 108");
  });
});

describe("validation", () => {
  it("cleans Kuwait mobiles", () => {
    expect(cleanMobile("+965 9876-5432")).toBe("98765432");
    expect(parentSchema.safeParse({ name: "Sara", mobile: "123" }).success).toBe(false);
    expect(parentSchema.safeParse({ name: "Sara", mobile: "00965 5123 4567", email: "" }).success).toBe(true);
  });
  it("rejects bad child details with friendly messages", () => {
    const r = childSchema.safeParse({ name: "<b>", grade: "G9" });
    expect(r.success).toBe(false);
    if (!r.success) expect(fieldErrors(r.error)).toEqual({ name: "Use letters only, like “Lina”.", grade: "Pick the grade your child is in." });
    expect(childSchema.safeParse({ name: "Noor-Al Huda", grade: "KG1" }).success).toBe(true);
  });
  it("blocks closed seasons and times that don't exist", () => {
    const r = enrollmentSchema.safeParse({ ...good, seasonId: "autumn26", periodId: "sat", shiftId: "evening" });
    expect(r.success).toBe(false);
    if (!r.success) expect(Object.keys(fieldErrors(r.error))).toContain("seasonId");
    expect(slotExists("summer27", "sat", "morning")).toBe(false);
  });
  it("checks cards: length, Luhn, expiry, CVC", () => {
    const schema = cardSchema(new Date("2026-12-06"));
    expect(schema.safeParse(okCard).success).toBe(true);
    const bad = schema.safeParse({ number: "4242 4242 4242 4241", exp: "11/26", cvc: "1" });
    expect(bad.success).toBe(false);
    if (!bad.success) expect(Object.keys(fieldErrors(bad.error)).sort()).toEqual(["cvc", "exp", "number"]);
  });
  it("finds the first lesson day", () => {
    expect(firstClassDate("winter27", "suntue")).toBe("2027-01-03"); // a Sunday
    expect(firstClassDate("winter27", "monwed")).toBe("2027-01-04");
  });
});

describe("bookings", () => {
  it("sets the price on the server, ignoring anything the browser sends", async () => {
    const r = await createEnrollment({ ...good, total: 1, discount: 999 });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.enrollment).toMatchObject({ status: "held", total: 108, rate: 0.1 });
  });

  it("holds spots, so the last spot can only be taken once", async () => {
    const before = (await getClasses("winter27", "suntue", "afternoon")).find((g) => g.id === "dolphins")!;
    expect(before.spots).toBe(2);
    const three = { ...good, shiftId: "afternoon", children: [{ name: "A", grade: "G1" }, { name: "B", grade: "G2" }, { name: "C", grade: "G3" }] };
    const r = await createEnrollment(three);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors["children.2.group"]).toBe("Only 2 spots left in Dolphins.");

    const [a, b] = await Promise.all([
      createEnrollment({ ...good, shiftId: "afternoon", children: [{ name: "A", grade: "G1" }, { name: "B", grade: "G1" }] }),
      createEnrollment({ ...good, shiftId: "afternoon", children: [{ name: "C", grade: "G2" }] }),
    ]);
    expect([a.ok, b.ok].filter(Boolean)).toHaveLength(1);
    const after = (await getClasses("winter27", "suntue", "afternoon")).find((g) => g.id === "dolphins")!;
    expect(after.spots).toBe(a.ok ? 0 : 1);
  });

  it("reports a full group", async () => {
    const r = await createEnrollment({ ...good, periodId: "monwed", children: [{ name: "Ali", grade: "G4" }] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors["children.0.group"]).toBe("Sharks is full at this time.");
  });

  it("gives spots back when released", async () => {
    const r = await createEnrollment({ ...good, shiftId: "afternoon", children: [{ name: "A", grade: "G1" }, { name: "B", grade: "G1" }] });
    if (!r.ok) throw new Error("expected ok");
    expect((await getClasses("winter27", "suntue", "afternoon")).find((g) => g.id === "dolphins")!.spots).toBe(0);
    await releaseEnrollment(r.enrollment.id);
    expect((await getClasses("winter27", "suntue", "afternoon")).find((g) => g.id === "dolphins")!.spots).toBe(2);
  });

  it("declines the test card, then pays once even if Pay is tapped twice", async () => {
    const r = await createEnrollment(good);
    if (!r.ok) throw new Error("expected ok");
    const declined = await payEnrollment(r.enrollment.id, { ...okCard, number: "4000 0000 0000 0002" });
    expect(declined).toMatchObject({ ok: false, code: "declined" });
    const invalid = await payEnrollment(r.enrollment.id, { ...okCard, number: "1234" });
    expect(invalid).toMatchObject({ ok: false, code: "invalid" });
    const paid = await payEnrollment(r.enrollment.id, okCard);
    const again = await payEnrollment(r.enrollment.id, okCard);
    expect(paid).toMatchObject({ ok: true, enrollment: { status: "paid", cardLast4: "4242" } });
    expect(again.ok).toBe(true);
    expect(await payEnrollment("EL-00000", okCard)).toMatchObject({ ok: false, code: "not_found" });
  });
});
