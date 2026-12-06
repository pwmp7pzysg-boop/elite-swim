import { promises as fs } from "node:fs";
import path from "node:path";

// A small JSON-file database. Every read and write goes through one queue, so two
// enrolments can never take the same last spot. Swap this file for a real database
// (Postgres, Supabase, etc.) without touching the rest of the app.

export type EnrollmentStatus = "held" | "paid" | "released";

export type EnrolledChild = {
  name: string;
  grade: string;
  groupId: string;
  start: string;
  end: string;
  school: string;
  health: string;
};

export type Enrollment = {
  id: string;
  status: EnrollmentStatus;
  createdAt: string;
  paidAt?: string;
  seasonId: string;
  periodId: string;
  shiftId: string;
  parent: { name: string; mobile: string; email: string };
  children: EnrolledChild[];
  unit: number;
  subtotal: number;
  rate: number;
  discount: number;
  total: number;
  firstClass: string;
  cardLast4?: string;
};

type Db = { enrollments: Enrollment[] };

export const HOLD_MINUTES = 10;

function dbPath() {
  if (process.env.ELITE_DB_PATH) return process.env.ELITE_DB_PATH;
  // Vercel can only write to /tmp. Bookings there are temporary: they reset whenever
  // Vercel starts a fresh server. Use a real database before taking real bookings.
  if (process.env.VERCEL) return path.join("/tmp", "elite-db.json");
  return path.join(process.cwd(), "data", "elite-db.json");
}

async function read(): Promise<Db> {
  try {
    const raw = await fs.readFile(/*turbopackIgnore: true*/ dbPath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<Db>;
    return { enrollments: Array.isArray(parsed.enrollments) ? parsed.enrollments : [] };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return { enrollments: [] };
    throw err;
  }
}

async function write(db: Db) {
  const file = dbPath();
  await fs.mkdir(/*turbopackIgnore: true*/ path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(/*turbopackIgnore: true*/ tmp, JSON.stringify(db, null, 2));
  await fs.rename(/*turbopackIgnore: true*/ tmp, file);
}

let queue: Promise<unknown> = Promise.resolve();

/** Run fn with exclusive access to the database. Return { save: true } data to persist changes. */
export function withDb<T>(fn: (db: Db) => T | Promise<T>, save = false): Promise<T> {
  const run = queue.then(async () => {
    const db = await read();
    const result = await fn(db);
    if (save) await write(db);
    return result;
  });
  queue = run.catch(() => undefined);
  return run;
}

/** A held enrolment keeps its spots for HOLD_MINUTES; a paid one keeps them for good. */
export function holdsSpots(e: Enrollment, now = Date.now()) {
  if (e.status === "paid") return true;
  if (e.status === "held") return now - Date.parse(e.createdAt) < HOLD_MINUTES * 60_000;
  return false;
}
