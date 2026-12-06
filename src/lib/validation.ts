import { z } from "zod";
import { GRADE_IDS, findSeason, findPeriod, slotExists } from "./catalog";

// Shared by the enrolment form (instant feedback) and the API (which never trusts the form).

export const MOBILE_RE = /^[2456789]\d{7}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME_RE = /^\p{L}[\p{L}\s'’-]*$/u;

export function cleanMobile(value: string) {
  let digits = value.replace(/[\s\-()]/g, "");
  if (digits.startsWith("+965")) digits = digits.slice(4);
  else if (digits.startsWith("00965")) digits = digits.slice(5);
  return digits;
}

export const childSchema = z.object({
  name: z
    .string({ message: "Add your child’s first name." })
    .trim()
    .min(1, { message: "Add your child’s first name." })
    .max(40, { message: "Keep the name under 40 letters." })
    .regex(NAME_RE, { message: "Use letters only, like “Lina”." }),
  grade: z.enum(GRADE_IDS, { message: "Pick the grade your child is in." }),
  school: z.string().trim().max(60, { message: "Keep the school name under 60 letters." }).optional().default(""),
  health: z.string().trim().max(300, { message: "Keep health notes under 300 letters." }).optional().default(""),
});

export const parentSchema = z.object({
  name: z.string({ message: "Add your name so the coach knows who to call." }).trim().min(2, { message: "Add your name so the coach knows who to call." }).max(60),
  mobile: z
    .string({ message: "Enter an 8-digit Kuwait mobile, like 9876 5432." })
    .transform(cleanMobile)
    .pipe(z.string().regex(MOBILE_RE, { message: "Enter an 8-digit Kuwait mobile, like 9876 5432." })),
  email: z
    .string()
    .trim()
    .refine((v) => v === "" || EMAIL_RE.test(v), { message: "Check the email, or leave it empty." })
    .optional()
    .default(""),
});

export const enrollmentSchema = z
  .object({
    seasonId: z.string(),
    periodId: z.string(),
    shiftId: z.string(),
    children: z
      .array(childSchema)
      .min(1, { message: "Add at least one child." })
      .max(5, { message: "You can enroll up to 5 children at once." }),
    parent: parentSchema,
  })
  .superRefine((b, ctx) => {
    const season = findSeason(b.seasonId);
    if (!season) ctx.addIssue({ code: "custom", path: ["seasonId"], message: "Pick a season." });
    else if (season.status !== "open") ctx.addIssue({ code: "custom", path: ["seasonId"], message: "Enrolment for this season is closed." });
    if (!findPeriod(b.periodId)) ctx.addIssue({ code: "custom", path: ["periodId"], message: "Pick the days." });
    else if (season && !slotExists(b.seasonId, b.periodId, b.shiftId))
      ctx.addIssue({ code: "custom", path: ["shiftId"], message: "There are no lessons at that time on those days." });
  });

export type EnrollmentInput = z.input<typeof enrollmentSchema>;
export type EnrollmentData = z.output<typeof enrollmentSchema>;

function luhn(n: string) {
  let sum = 0;
  let alt = false;
  for (let i = n.length - 1; i >= 0; i--) {
    let d = Number(n[i]);
    if (alt) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export function cardSchema(now = new Date()) {
  return z.object({
    number: z
      .string()
      .transform((v) => v.replace(/\D/g, ""))
      .refine((v) => v.length === 16 && luhn(v), { message: "Check the 16-digit card number." }),
    exp: z
      .string()
      .trim()
      .superRefine((v, ctx) => {
        const m = v.match(/^(\d{2})\s*\/\s*(\d{2})$/);
        if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) {
          ctx.addIssue({ code: "custom", message: "Use MM/YY, like 08/28." });
          return;
        }
        const firstDayAfter = new Date(2000 + Number(m[2]), Number(m[1]), 1);
        if (firstDayAfter <= now) ctx.addIssue({ code: "custom", message: "This card has expired." });
      }),
    cvc: z.string().trim().regex(/^\d{3,4}$/, { message: "3 digits on the back." }),
  });
}

/** Turn zod issues into { "children.0.name": "message" }, keeping the first message per field. */
export function fieldErrors(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join(".") || "_form";
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}
