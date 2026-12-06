import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

// Staff sign-in for the club dashboard: one shared passcode from ADMIN_PASSCODE.
// Good enough for a club laptop; switch to real accounts before the site holds many families.

export const STAFF_COOKIE = "elite_staff";

export function staffPasscode() {
  const fromEnv = process.env.ADMIN_PASSCODE;
  if (fromEnv) return fromEnv;
  return process.env.NODE_ENV === "production" ? null : "elite-staff"; // local development only
}

export function tokenFor(passcode: string) {
  return createHash("sha256").update(`elite-swim:${passcode}`).digest("hex");
}

export function passcodeMatches(attempt: string) {
  const pass = staffPasscode();
  if (!pass) return false;
  const a = Buffer.from(tokenFor(attempt));
  const b = Buffer.from(tokenFor(pass));
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function isStaff() {
  const pass = staffPasscode();
  if (!pass) return false;
  const token = (await cookies()).get(STAFF_COOKIE)?.value;
  return token === tokenFor(pass);
}
