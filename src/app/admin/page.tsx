import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { LogOut } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SEASONS, findGroup, findPeriod, findSeason, findShift } from "@/lib/catalog";
import { formatDay } from "@/lib/dates";
import { kd } from "@/lib/pricing";
import { getSeasonTimetable, listEnrollments } from "@/lib/server/enrollments";
import { holdsSpots, type Enrollment } from "@/lib/server/store";
import { cn } from "@/lib/utils";
import { signOut } from "./actions";
import { isStaff } from "./auth";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Staff", robots: { index: false } };

export default function AdminPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-[max(16px,env(safe-area-inset-left))] py-8">
      <Suspense fallback={<Skeleton className="mx-auto h-72 w-full max-w-sm rounded-xl" />}>
        <Gate />
      </Suspense>
    </main>
  );
}

async function Gate() {
  if (!(await isStaff())) return <LoginForm />;
  return <Dashboard />;
}

async function Dashboard() {
  await connection();
  const all = await listEnrollments();
  const paid = all.filter((e) => e.status === "paid");
  const openSeasons = SEASONS.filter((s) => s.status === "open");
  const timetables = await Promise.all(openSeasons.map((s) => getSeasonTimetable(s.id)));
  const sum = (f: (e: Enrollment) => number) => Math.round(paid.reduce((t, e) => t + f(e), 0) * 1000) / 1000;

  const stats = [
    { label: "Paid bookings", value: String(paid.length) },
    { label: "Children enrolled", value: String(sum((e) => e.children.length)) },
    { label: "Collected", value: kd(sum((e) => e.total)) },
    { label: "Family rewards given", value: kd(sum((e) => e.discount)) },
  ];

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold">Club dashboard</h1>
          <p className="text-muted-foreground">Enrolments and spots left in every group, live from the booking system.</p>
        </div>
        <form action={signOut}>
          <Button variant="outline" type="submit" className="h-10 gap-2">
            <LogOut /> Sign out
          </Button>
        </form>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} size="sm" className="bg-card/80 px-4">
            <span className="text-sm text-muted-foreground">{s.label}</span>
            <b className="text-2xl font-bold tracking-tight tabular-nums">{s.value}</b>
          </Card>
        ))}
      </div>

      <Card className="bg-card/80">
        <CardHeader>
          <CardTitle>Spots by group</CardTitle>
          <CardDescription>Paid places and places held for 10 minutes during checkout both count as taken.</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue={openSeasons[0]?.id}>
            <TabsList className="mb-3">
              {openSeasons.map((s) => (
                <TabsTrigger key={s.id} value={s.id}>
                  {s.name} {s.year}
                </TabsTrigger>
              ))}
            </TabsList>
            {openSeasons.map((s, i) => (
              <TabsContent key={s.id} value={s.id}>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Days</TableHead>
                        <TableHead>Time</TableHead>
                        <TableHead>Group</TableHead>
                        <TableHead className="w-[40%]">Taken</TableHead>
                        <TableHead className="text-right">Left</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {timetables[i].flatMap((t) =>
                        t.groups.map((g) => {
                          const taken = g.cap - g.spots;
                          return (
                            <TableRow key={t.periodId + t.shiftId + g.id}>
                              <TableCell>{findPeriod(t.periodId)?.label}</TableCell>
                              <TableCell className="tabular-nums">{g.start}</TableCell>
                              <TableCell>{g.name}</TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
                                    <span
                                      className={cn("block h-full rounded-full", g.spots === 0 ? "bg-destructive" : g.spots <= 3 ? "bg-warning" : "bg-success")}
                                      style={{ width: `${(taken / g.cap) * 100}%` }}
                                    />
                                  </span>
                                  <span className="w-12 text-right text-muted-foreground tabular-nums">
                                    {taken}/{g.cap}
                                  </span>
                                </div>
                              </TableCell>
                              <TableCell className="text-right">
                                {g.spots === 0 ? <Badge variant="destructive">Full</Badge> : <span className="tabular-nums">{g.spots}</span>}
                              </TableCell>
                            </TableRow>
                          );
                        }),
                      )}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>

      <Card className="bg-card/80">
        <CardHeader>
          <CardTitle>Recent bookings</CardTitle>
          <CardDescription>Newest first. Held bookings turn into released ones after 10 minutes without payment.</CardDescription>
        </CardHeader>
        <CardContent>
          {all.length === 0 ? (
            <p className="rounded-lg border border-dashed p-6 text-center text-muted-foreground">No bookings yet. They show up here the moment a parent pays.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Booking</TableHead>
                    <TableHead>Parent</TableHead>
                    <TableHead>Children</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {all.slice(0, 50).map((e) => {
                    const status = e.status === "held" && !holdsSpots(e) ? "released" : e.status;
                    return (
                      <TableRow key={e.id}>
                        <TableCell className="font-medium tabular-nums">
                          {e.id}
                          <span className="block text-xs text-muted-foreground">{formatDay(e.createdAt)}</span>
                        </TableCell>
                        <TableCell>
                          {e.parent.name}
                          <span className="block text-xs text-muted-foreground tabular-nums">+965 {e.parent.mobile}</span>
                        </TableCell>
                        <TableCell>
                          {e.children.map((c) => (
                            <span key={c.name + c.groupId} className="block">
                              {c.name} <span className="text-muted-foreground">· {findGroup(c.groupId)?.name}</span>
                              {c.health && <span className="block text-xs text-warning">Note: {c.health}</span>}
                            </span>
                          ))}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {findSeason(e.seasonId)?.name} · {findPeriod(e.periodId)?.label} · {findShift(e.shiftId)?.label}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{kd(e.total)}</TableCell>
                        <TableCell>
                          <Badge variant={status === "paid" ? "default" : status === "held" ? "secondary" : "outline"} className={cn(status === "paid" && "bg-success/15 text-success")}>
                            {status === "paid" ? "Paid" : status === "held" ? "Held" : "Released"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
