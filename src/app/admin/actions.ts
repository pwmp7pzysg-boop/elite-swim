"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { STAFF_COOKIE, passcodeMatches, staffPasscode, tokenFor } from "./auth";

export type LoginState = { error?: string };

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const attempt = String(formData.get("passcode") ?? "");
  if (!staffPasscode()) return { error: "Staff sign-in is off. Set ADMIN_PASSCODE on the server." };
  if (!passcodeMatches(attempt)) return { error: "That passcode isn’t right. Check with the club manager." };
  (await cookies()).set(STAFF_COOKIE, tokenFor(attempt), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/admin",
    maxAge: 60 * 60 * 12,
  });
  redirect("/admin");
}

export async function signOut() {
  (await cookies()).delete({ name: STAFF_COOKIE, path: "/admin" });
  redirect("/admin");
}
