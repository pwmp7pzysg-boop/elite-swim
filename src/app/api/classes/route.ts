import type { NextRequest } from "next/server";
import { getClasses, getSeasonTimetable } from "@/lib/server/enrollments";

// GET /api/classes?season=winter27&period=suntue&shift=afternoon -> groups with live spots
// GET /api/classes?season=winter27 -> every day/time of the season (used for "other times")
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const season = params.get("season") ?? "";
  const period = params.get("period");
  const shift = params.get("shift");
  if (!season) return Response.json({ error: "season is required" }, { status: 400 });
  if (period && shift) return Response.json({ classes: await getClasses(season, period, shift) });
  return Response.json({ timetable: await getSeasonTimetable(season) });
}
