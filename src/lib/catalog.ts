// Elite Swim Club catalogue: seasons, days, times and groups.
// Plain data, safe to import from both server and client code.

export type SeasonStatus = "open" | "closed";

export type Season = {
  id: string;
  name: string;
  year: number;
  start: string; // YYYY-MM-DD
  end: string;
  weeks: number;
  perWeek: number;
  price: number; // KD per child
  status: SeasonStatus;
  note?: string;
};

export const SEASONS: Season[] = [
  { id: "autumn26", name: "Autumn", year: 2026, start: "2026-09-20", end: "2026-12-10", weeks: 12, perWeek: 2, price: 55, status: "closed" },
  { id: "winter27", name: "Winter", year: 2027, start: "2027-01-03", end: "2027-03-25", weeks: 12, perWeek: 2, price: 60, status: "open", note: "Heated indoor pool" },
  { id: "spring27", name: "Spring", year: 2027, start: "2027-04-04", end: "2027-06-10", weeks: 10, perWeek: 2, price: 50, status: "open", note: "Ends with a mini gala" },
  { id: "summer27", name: "Summer", year: 2027, start: "2027-06-20", end: "2027-08-26", weeks: 10, perWeek: 2, price: 70, status: "open", note: "Weekdays only" },
];

export const PERIODS = [
  { id: "suntue", label: "Sun & Tue", days: [0, 2] },
  { id: "monwed", label: "Mon & Wed", days: [1, 3] },
  { id: "sat", label: "Saturday", days: [6] },
] as const;
export type Period = (typeof PERIODS)[number];

export const SHIFTS = [
  { id: "morning", label: "Morning", start: "09:00", end: "11:00", periods: ["sat"] },
  { id: "afternoon", label: "Afternoon", start: "16:00", end: "18:00", periods: ["suntue", "monwed"] },
  { id: "evening", label: "Evening", start: "18:00", end: "20:00", periods: ["suntue", "monwed"] },
] as const;
export type Shift = (typeof SHIFTS)[number];

export const GRADE_IDS = ["KG1", "KG2", "G1", "G2", "G3", "G4", "G5", "G6"] as const;
export type GradeId = (typeof GRADE_IDS)[number];
export const GRADES: { id: GradeId; label: string }[] = [
  { id: "KG1", label: "KG 1" }, { id: "KG2", label: "KG 2" },
  { id: "G1", label: "Grade 1" }, { id: "G2", label: "Grade 2" }, { id: "G3", label: "Grade 3" },
  { id: "G4", label: "Grade 4" }, { id: "G5", label: "Grade 5" }, { id: "G6", label: "Grade 6" },
];

export type Group = {
  id: "ducklings" | "dolphins" | "sharks";
  name: string;
  grades: GradeId[];
  ages: string;
  offset: number; // minutes after the shift starts
  len: number; // class length in minutes
  ratio: string;
  cap: number;
  level: string;
};

export const GROUPS: Group[] = [
  { id: "ducklings", name: "Ducklings", grades: ["KG1", "KG2"], ages: "3–5", offset: 0, len: 30, ratio: "1 coach for 4 kids", cap: 8, level: "Water confidence and floating" },
  { id: "dolphins", name: "Dolphins", grades: ["G1", "G2", "G3"], ages: "6–8", offset: 30, len: 45, ratio: "1 coach for 6 kids", cap: 12, level: "Kicking, breathing and first strokes" },
  { id: "sharks", name: "Sharks", grades: ["G4", "G5", "G6"], ages: "9–12", offset: 75, len: 45, ratio: "1 coach for 8 kids", cap: 12, level: "Freestyle, backstroke and dives" },
];

// Seats already taken before this app (club records). Other slots get a stable fill.
const BASE_TAKEN: Record<string, number> = {
  "winter27|monwed|evening|sharks": 12,
  "winter27|suntue|afternoon|dolphins": 10,
  "winter27|suntue|afternoon|ducklings": 7,
  "spring27|monwed|afternoon|ducklings": 8,
};

export const findSeason = (id: string) => SEASONS.find((s) => s.id === id);
export const findPeriod = (id: string) => PERIODS.find((p) => p.id === id);
export const findShift = (id: string) => SHIFTS.find((s) => s.id === id);
export const findGroup = (id: string) => GROUPS.find((g) => g.id === id);
export const gradeLabel = (id: string) => GRADES.find((g) => g.id === id)?.label ?? id;
export const groupForGrade = (grade: string | null | undefined) =>
  grade ? GROUPS.find((g) => (g.grades as string[]).includes(grade)) : undefined;

export const slotKey = (seasonId: string, periodId: string, shiftId: string, groupId: string) =>
  [seasonId, periodId, shiftId, groupId].join("|");

function hash(s: string) {
  let h = 7;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

export function baseTaken(key: string, cap: number) {
  return key in BASE_TAKEN ? BASE_TAKEN[key] : 2 + (hash(key) % (cap - 4));
}

export function shiftRunsOn(periodId: string, shiftId: string) {
  const shift = findShift(shiftId);
  return !!shift && (shift.periods as readonly string[]).includes(periodId);
}

/** True when the club runs any lessons for this season on these days and time. */
export function slotExists(seasonId: string, periodId: string, shiftId: string) {
  if (!findSeason(seasonId) || !findPeriod(periodId)) return false;
  if (seasonId === "summer27" && periodId === "sat") return false; // no Saturday lessons in Summer
  return shiftRunsOn(periodId, shiftId);
}

export function addMinutes(hhmm: string, minutes: number) {
  const [h, m] = hhmm.split(":").map(Number);
  const t = h * 60 + m + minutes;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

export function classTimes(shiftId: string, group: Group) {
  const shift = findShift(shiftId);
  if (!shift) return { start: "", end: "" };
  return { start: addMinutes(shift.start, group.offset), end: addMinutes(shift.start, group.offset + group.len) };
}

/** First lesson date (YYYY-MM-DD) on or after the season start that falls on one of the period's days. */
export function firstClassDate(seasonId: string, periodId: string) {
  const season = findSeason(seasonId);
  const period = findPeriod(periodId);
  if (!season || !period) return null;
  const [y, m, d] = season.start.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  for (let i = 0; i < 7; i++) {
    if ((period.days as readonly number[]).includes(date.getUTCDay())) break;
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return date.toISOString().slice(0, 10);
}

export type ClassSlot = Group & { start: string; end: string; spots: number };
