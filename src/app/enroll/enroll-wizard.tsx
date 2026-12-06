"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { AlertCircle, ArrowLeft, ArrowRight, Check, Loader2, Lock, Plus, Waves, X } from "lucide-react";
import { burstAt } from "@/components/bubbles";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Toggle } from "@/components/ui/toggle";
import {
  GRADES,
  GROUPS,
  PERIODS,
  SEASONS,
  SHIFTS,
  findPeriod,
  findSeason,
  findShift,
  firstClassDate,
  gradeLabel,
  groupForGrade,
  type ClassSlot,
  type GradeId,
} from "@/lib/catalog";
import { formatDay } from "@/lib/dates";
import { kd, quote } from "@/lib/pricing";
import { childSchema, fieldErrors, parentSchema } from "@/lib/validation";
import { cn } from "@/lib/utils";
import type { Enrollment } from "@/lib/server/store";

type Kid = { key: string; name: string; grade: GradeId | null; school: string; health: string };
type Parent = { name: string; mobile: string; email: string };
type Timetable = { periodId: string; shiftId: string; groups: ClassSlot[] }[];
type Alternative = { periodId: string; shiftId: string; slot: ClassSlot };

const STEPS = ["Season", "Class", "Children", "Review", "Pay"] as const;
let kidCounter = 0;
const newKid = (): Kid => ({ key: `kid-${++kidCounter}`, name: "", grade: null, school: "", health: "" });

export function EnrollWizard() {
  const router = useRouter();
  const params = useSearchParams();
  const preset = SEASONS.find((s) => s.id === params.get("season") && s.status === "open")?.id ?? null;

  const [step, setStep] = useState(preset ? 1 : 0);
  const [seasonId, setSeasonId] = useState<string | null>(preset);
  const [periodId, setPeriodId] = useState<string | null>(null);
  const [shiftId, setShiftId] = useState<string | null>(null);
  const [groupId, setGroupId] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; classes: ClassSlot[] | null; error: boolean } | null>(null);
  const [kids, setKids] = useState<Kid[]>(() => [newKid()]);
  const [parent, setParent] = useState<Parent>({ name: "", mobile: "", email: "" });
  const [showErrors, setShowErrors] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [card, setCard] = useState({ number: "4242 4242 4242 4242", exp: "08/28", cvc: "123" });
  const [payError, setPayError] = useState<string | null>(null);
  const [payErrors, setPayErrors] = useState<Record<string, string>>({});
  const [fullSheet, setFullSheet] = useState<{ groupName: string; options: Alternative[] | null } | null>(null);
  const rewardRef = useRef<HTMLDivElement>(null);

  const season = seasonId ? findSeason(seasonId) : undefined;
  const period = periodId ? findPeriod(periodId) : undefined;
  const shift = shiftId ? findShift(shiftId) : undefined;

  // ---- live class spots from the API ----
  // The request key says which answer we're waiting for; a stale answer means "loading".
  const classKey = seasonId && periodId && shiftId ? `${seasonId}|${periodId}|${shiftId}|${reload}` : null;
  useEffect(() => {
    if (!classKey) return;
    const [s, p, sh] = classKey.split("|");
    const ctrl = new AbortController();
    fetch(`/api/classes?season=${s}&period=${p}&shift=${sh}`, { signal: ctrl.signal, cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: { classes: ClassSlot[] }) => {
        setLoaded({ key: classKey, classes: data.classes, error: false });
        setGroupId((g) => (g && data.classes.some((c) => c.id === g && c.spots > 0) ? g : null));
      })
      .catch((err: unknown) => {
        if ((err as Error).name !== "AbortError") setLoaded({ key: classKey, classes: null, error: true });
      });
    return () => ctrl.abort();
  }, [classKey]);
  const current = loaded && loaded.key === classKey ? loaded : null;
  const classes = current?.classes ?? null;
  const classesState: "idle" | "loading" | "error" | "ready" = !classKey ? "idle" : !current ? "loading" : current.error ? "error" : "ready";

  const go = useCallback((next: number) => {
    setStep(next);
    setShowErrors(false);
    window.scrollTo({ top: 0 });
  }, []);

  const releaseHold = useCallback(() => {
    if (enrollment && enrollment.status === "held") fetch(`/api/enrollments/${enrollment.id}`, { method: "DELETE" }).catch(() => {});
    setEnrollment(null);
    setPayError(null);
  }, [enrollment]);

  const back = () => {
    if (step === 4) releaseHold();
    if (step === 0) router.push("/");
    else go(step - 1);
  };

  // ---- children: group, errors ----
  const kidGroup = (k: Kid, i: number) => groupForGrade(k.grade) ?? (i === 0 && groupId ? GROUPS.find((g) => g.id === groupId) : undefined);
  const kidErrors = (): Record<string, string> => {
    const errs: Record<string, string> = {};
    const need: Record<string, number> = {};
    kids.forEach((k, i) => {
      const r = childSchema.safeParse({ ...k, grade: k.grade ?? undefined });
      if (!r.success) for (const [f, m] of Object.entries(fieldErrors(r.error))) errs[`children.${i}.${f}`] = m;
      const g = groupForGrade(k.grade);
      if (g && classes) {
        need[g.id] = (need[g.id] ?? 0) + 1;
        const slot = classes.find((c) => c.id === g.id);
        if (!slot) errs[`children.${i}.group`] = "There are no lessons for this group at this time.";
        else if (need[g.id] > slot.spots)
          errs[`children.${i}.group`] = slot.spots === 0 ? `${g.name} is full at this time.` : `Only ${slot.spots} spot${slot.spots === 1 ? "" : "s"} left in ${g.name}.`;
      }
    });
    for (const [k, v] of Object.entries(serverErrors)) if (k.startsWith("children.") && !(k in errs)) errs[k] = v;
    return errs;
  };
  const parentErrors = (): Record<string, string> => {
    const r = parentSchema.safeParse(parent);
    const errs: Record<string, string> = r.success ? {} : Object.fromEntries(Object.entries(fieldErrors(r.error)).map(([k, v]) => [`parent.${k}`, v]));
    for (const [k, v] of Object.entries(serverErrors)) if (k.startsWith("parent.") && !(k in errs)) errs[k] = v;
    return errs;
  };

  const updateKid = (i: number, patch: Partial<Kid>) => {
    setKids((ks) => ks.map((k, j) => (j === i ? { ...k, ...patch } : k)));
    setServerErrors((e) => Object.fromEntries(Object.entries(e).filter(([key]) => !key.startsWith(`children.${i}.`))));
  };
  const addKid = () => {
    const n = kids.length + 1;
    setKids((ks) => [...ks, newKid()]);
    if (n === 2 || n === 3) {
      toast.success(`Family reward unlocked: ${n === 2 ? "10" : "15"}% off!`);
      requestAnimationFrame(() => {
        const box = rewardRef.current;
        if (!box) return;
        box.classList.remove("pop");
        void box.offsetWidth;
        box.classList.add("pop");
        const r = box.getBoundingClientRect();
        burstAt(r.left + 30, r.top + 30, 18);
      });
    }
    setTimeout(() => document.getElementById(`kname-${n - 1}`)?.focus(), 120);
  };

  // ---- "group full" sheet with other times ----
  const openFull = async (gid: string) => {
    const group = GROUPS.find((g) => g.id === gid)!;
    setFullSheet({ groupName: group.name, options: null });
    try {
      const res = await fetch(`/api/classes?season=${seasonId}`, { cache: "no-store" });
      const data = (await res.json()) as { timetable: Timetable };
      const options = data.timetable
        .filter((t) => !(t.periodId === periodId && t.shiftId === shiftId))
        .map((t) => ({ periodId: t.periodId, shiftId: t.shiftId, slot: t.groups.find((g) => g.id === gid)! }))
        .filter((o) => o.slot && o.slot.spots > 0)
        .sort((a, b) => b.slot.spots - a.slot.spots)
        .slice(0, 3);
      setFullSheet({ groupName: group.name, options });
    } catch {
      setFullSheet({ groupName: group.name, options: [] });
    }
  };
  const switchTo = (o: Alternative) => {
    setPeriodId(o.periodId);
    setShiftId(o.shiftId);
    setGroupId(o.slot.id);
    setFullSheet(null);
    toast(`Switched to ${findPeriod(o.periodId)?.label} at ${o.slot.start}. ${o.slot.name} has spots.`);
  };

  // ---- submit: hold spots, then pay ----
  const submitReview = async () => {
    const pe = parentErrors();
    if (Object.keys(pe).length) {
      setShowErrors(true);
      nudge();
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/enrollments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seasonId, periodId, shiftId, parent, children: kids.map(({ name, grade, school, health }) => ({ name, grade, school, health })) }),
      });
      const data = (await res.json()) as { ok: true; enrollment: Enrollment } | { ok: false; errors: Record<string, string> };
      if (data.ok) {
        setEnrollment(data.enrollment);
        setPayError(null);
        setPayErrors({});
        go(4);
        return;
      }
      setServerErrors(data.errors);
      setShowErrors(true);
      if (Object.keys(data.errors).some((k) => k.startsWith("children."))) {
        setReload((n) => n + 1);
        go(2);
        setShowErrors(true);
        toast.error("A spot changed while you were filling in. Check the highlighted child.");
      } else if (!Object.keys(data.errors).some((k) => k.startsWith("parent."))) {
        toast.error(Object.values(data.errors)[0] ?? "Something went wrong. Try again.");
      } else nudge();
    } catch {
      toast.error("We couldn’t reach the club. Check you’re online and try again.");
    } finally {
      setBusy(false);
    }
  };

  const submitPay = async () => {
    if (!enrollment || busy) return;
    setBusy(true);
    setPayErrors({});
    try {
      const res = await fetch(`/api/enrollments/${enrollment.id}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(card),
      });
      const data = (await res.json()) as
        | { ok: true; enrollment: Enrollment }
        | { ok: false; code: "invalid"; errors: Record<string, string> }
        | { ok: false; code: string; message: string };
      if (data.ok) {
        burstAt(window.innerWidth / 2, window.innerHeight / 3, 26);
        router.push(`/enroll/confirmation/${data.enrollment.id}`);
        return;
      }
      if ("errors" in data) {
        setPayError(null);
        setPayErrors(data.errors);
        nudge();
      } else {
        setPayError(data.message);
        requestAnimationFrame(() => document.getElementById("pay-error")?.scrollIntoView({ block: "center", behavior: "smooth" }));
      }
      setBusy(false);
    } catch {
      setPayError("We couldn’t reach the payment service. No money was taken. Check you’re online and try again.");
      setBusy(false);
    }
  };

  // ---- bottom bar per step ----
  const n = kids.length;
  const q = season ? quote(season.id, n) : null;
  let bar: { summary?: React.ReactNode; label: string; onClick: () => void; wait?: boolean } | null = null;
  if (step === 1) {
    const missing = !periodId ? "period" : !shiftId ? "shift" : !groupId ? "group" : null;
    bar = {
      label: missing === "period" ? "Pick the days" : missing === "shift" ? "Pick a time" : missing === "group" ? "Pick a group" : "Next: add your child",
      onClick: () => (missing ? nudge(`sec-${missing}`) : go(2)),
    };
  } else if (step === 2 && q) {
    bar = {
      summary: (
        <>
          {n} child{n > 1 ? "ren" : ""} · {q.rate ? <span className="font-semibold text-reward">Family reward −{q.rate * 100}%</span> : "Add a 2nd child to save 10%"}
          <b className="block text-xl font-bold tracking-tight text-foreground tabular-nums">{kd(q.total)}</b>
        </>
      ),
      label: "Next: review",
      onClick: () => {
        if (Object.keys(kidErrors()).length) {
          setShowErrors(true);
          nudge();
        } else go(3);
      },
    };
  } else if (step === 3 && q) {
    bar = {
      summary: (
        <>
          Total to pay<b className="block text-xl font-bold tracking-tight text-foreground tabular-nums">{kd(q.total)}</b>
        </>
      ),
      label: busy ? "Holding spots…" : "Go to payment",
      wait: busy,
      onClick: submitReview,
    };
  } else if (step === 4 && enrollment) {
    bar = {
      summary: busy ? undefined : (
        <>
          Pay securely<b className="block text-xl font-bold tracking-tight text-foreground tabular-nums">{kd(enrollment.total)}</b>
        </>
      ),
      label: busy ? "Paying…" : `${payError ? "Try again · " : "Pay "}${kd(enrollment.total)}`,
      wait: busy,
      onClick: submitPay,
    };
  }

  return (
    <div className="flex flex-1 flex-col">
      {/* step header */}
      <div className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-20 border-b bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-[max(16px,env(safe-area-inset-left))] py-2.5">
          <Button variant="outline" size="icon-lg" className="size-11" onClick={back} aria-label="Go back">
            <ArrowLeft />
          </Button>
          <div className="min-w-0 flex-1">
            <div className="flex justify-between text-[13px] text-muted-foreground">
              <span>Step {step + 1} of 5</span>
              <b className="font-semibold text-foreground">{STEPS[step]}</b>
            </div>
            <div className="mt-1.5 grid grid-cols-5 gap-1" aria-hidden="true">
              {STEPS.map((s, i) => (
                <i key={s} className={cn("h-1.5 rounded-full", i <= step ? "bg-primary" : "bg-secondary")} />
              ))}
            </div>
          </div>
        </div>
      </div>

      <main className="mx-auto w-full max-w-6xl flex-1 px-[max(16px,env(safe-area-inset-left))] pt-6 pb-[calc(8rem+env(safe-area-inset-bottom))]">
        {step === 0 && (
          <section className="grid gap-5">
            <Head title="Choose a season" text="Each season has two lessons a week." />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {SEASONS.map((s) => {
                const closed = s.status !== "open";
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={closed}
                    onClick={() => {
                      if (s.id !== seasonId) {
                        setSeasonId(s.id);
                        setPeriodId(null);
                        setShiftId(null);
                        setGroupId(null);
                      }
                      go(1);
                    }}
                    className="group grid gap-3 rounded-xl bg-card/80 p-4 text-left ring-1 ring-foreground/10 transition hover:ring-primary/60 active:scale-[.99] disabled:opacity-55"
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span>
                        <span className="block font-display text-2xl font-semibold">
                          {s.name} {s.year}
                        </span>
                        <span className="text-sm text-muted-foreground">
                          {formatDay(s.start)} – {formatDay(s.end)}
                        </span>
                      </span>
                      <span className="text-right text-xl font-bold whitespace-nowrap">
                        {kd(s.price)}
                        <span className="block text-xs font-normal text-muted-foreground">per child</span>
                      </span>
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {s.weeks} weeks · {s.perWeek} lessons a week{s.note ? ` · ${s.note}` : ""}
                    </span>
                    {closed ? <Badge variant="secondary">In progress · enrolment closed</Badge> : <Badge className="bg-success/15 text-success">Open for enrolment</Badge>}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {step === 1 && season && (
          <section className="grid gap-8">
            <Head
              eyebrow={`${season.name} ${season.year} · ${formatDay(season.start)} – ${formatDay(season.end)}`}
              title="When can your child swim?"
            />
            <div id="sec-period" className="grid gap-3">
              <h3 className="text-lg font-semibold">1. Which days?</h3>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Days">
                {PERIODS.map((p) => (
                  <Chip
                    key={p.id}
                    pressed={periodId === p.id}
                    onPressedChange={() => {
                      setPeriodId(p.id);
                      const valid = SHIFTS.filter((s) => (s.periods as readonly string[]).includes(p.id));
                      if (!valid.some((s) => s.id === shiftId)) setShiftId(valid.length === 1 ? valid[0].id : null);
                    }}
                  >
                    {p.label}
                  </Chip>
                ))}
              </div>
            </div>
            <div id="sec-shift" className="grid gap-3">
              <h3 className="text-lg font-semibold">2. What time?</h3>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Time">
                {(period ? SHIFTS.filter((s) => (s.periods as readonly string[]).includes(period.id)) : SHIFTS).map((s) => (
                  <Chip
                    key={s.id}
                    pressed={shiftId === s.id}
                    disabled={!period}
                    onPressedChange={() => setShiftId(s.id)}
                    className="h-auto min-w-[150px] flex-1 flex-col items-start gap-0 px-4 py-3 sm:flex-none"
                  >
                    <span className="font-display text-[28px] leading-none font-semibold tabular-nums">{s.start}</span>
                    <span className="text-[13px] font-normal opacity-85">
                      {s.label} · until {s.end}
                    </span>
                  </Chip>
                ))}
              </div>
              {!period && <p className="text-sm text-muted-foreground">Pick the days first.</p>}
            </div>
            <div id="sec-group" className="grid gap-3">
              <div>
                <h3 className="text-lg font-semibold">3. Which group?</h3>
                <p className="text-sm text-muted-foreground">Groups go by school grade. Each child gets their own group on the next step.</p>
              </div>
              {!period || !shift ? (
                <EmptyState icon={<Waves />} text="Pick the days and a time first. Then the groups and their spots show here." />
              ) : classesState === "loading" || classesState === "idle" ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-44 rounded-xl" />
                  ))}
                  <p className="flex items-center gap-2 text-sm text-muted-foreground sm:col-span-2 lg:col-span-3">
                    <Loader2 className="size-4 animate-spin" /> Checking spots…
                  </p>
                </div>
              ) : classesState === "error" ? (
                <Alert variant="destructive" className="border-destructive/50 bg-destructive/10 p-4">
                  <AlertCircle />
                  <AlertTitle>We couldn’t load the groups</AlertTitle>
                  <AlertDescription className="grid gap-3">
                    Check that you’re online, then try again. Your choices are kept.
                    <Button variant="outline" className="h-10 w-fit" onClick={() => setReload((r) => r + 1)}>
                      Try again
                    </Button>
                  </AlertDescription>
                </Alert>
              ) : !classes?.length ? (
                <EmptyState
                  icon={<Waves />}
                  title={`No ${period.label} lessons in ${season.name}`}
                  text={`The pool is closed for lessons on these days in ${season.name}. Sun & Tue still has spots.`}
                  action={
                    <Button variant="outline" className="h-10" onClick={() => { setPeriodId("suntue"); setShiftId(null); }}>
                      Show Sun &amp; Tue
                    </Button>
                  }
                />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {classes.map((g) => {
                    const full = g.spots <= 0;
                    const low = !full && g.spots <= 3;
                    const selected = groupId === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          if (full) return void openFull(g.id);
                          setGroupId(g.id);
                          if (kids[0].grade && groupForGrade(kids[0].grade)?.id !== g.id) updateKid(0, { grade: null });
                        }}
                        className={cn(
                          "grid gap-3 rounded-xl bg-card/80 p-4 text-left ring-1 ring-foreground/10 transition active:scale-[.99]",
                          selected ? "shadow-[0_10px_30px] shadow-primary/20 ring-2 ring-primary" : "hover:ring-primary/60",
                          full && "ring-dashed opacity-90",
                        )}
                      >
                        <span className="flex items-start justify-between gap-3">
                          <span>
                            <span className="block text-xl font-semibold">{g.name}</span>
                            <span className="text-sm text-muted-foreground">
                              Ages {g.ages} · {g.grades.map(gradeLabel).join(", ")}
                            </span>
                          </span>
                          {full ? (
                            <Badge variant="destructive">Full</Badge>
                          ) : low ? (
                            <Badge className="bg-warning/15 text-warning">{g.spots} left</Badge>
                          ) : (
                            <Badge className="bg-success/15 text-success">{g.spots} spots</Badge>
                          )}
                        </span>
                        <span className={cn("font-display text-[40px] leading-none font-semibold tabular-nums", full && "opacity-45")}>
                          {g.start} <span className="font-sans text-[15px] font-medium text-muted-foreground">– {g.end}</span>
                        </span>
                        <span className="h-2 overflow-hidden rounded-full bg-secondary">
                          <span
                            className={cn("block h-full rounded-full", full ? "bg-destructive" : low ? "bg-warning" : "bg-success")}
                            style={{ width: `${Math.round(((g.cap - g.spots) / g.cap) * 100)}%` }}
                          />
                        </span>
                        <span className="flex items-center justify-between gap-2 border-t pt-3 text-sm text-muted-foreground">
                          {full ? "Tap to see other times or join the waitlist" : `${g.level} · ${g.ratio}`}
                          <span className={cn("grid size-9 flex-none place-items-center rounded-lg", selected ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground")}>
                            {selected ? <Check className="size-4" /> : <ArrowRight className="size-4" />}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {step === 2 && season && period && shift && q && (
          <section className="grid gap-5 md:grid-cols-[1.15fr_.85fr] md:items-start">
            <div className="grid gap-4">
              <Head eyebrow={`${season.name} · ${period.label} · ${shift.label}`} title="Who’s swimming?" text="Just a first name and a grade. We pick the right group." />
              {kids.map((k, i) => (
                <KidCard
                  key={k.key}
                  kid={k}
                  index={i}
                  count={kids.length}
                  group={kidGroup(k, i)}
                  slot={classes?.find((c) => c.id === kidGroup(k, i)?.id)}
                  errors={showErrors ? kidErrors() : {}}
                  onChange={(patch) => updateKid(i, patch)}
                  onRemove={() => setKids((ks) => ks.filter((_, j) => j !== i))}
                  onSeeOtherTimes={(gid) => openFull(gid)}
                />
              ))}
              {kids.length < 5 && (
                <button
                  type="button"
                  onClick={addKid}
                  className="flex w-full items-center gap-4 rounded-xl border border-dashed border-primary/60 bg-primary/5 p-4 text-left transition hover:bg-primary/10"
                >
                  <span className="grid size-10 flex-none place-items-center rounded-lg bg-primary text-primary-foreground">
                    <Plus />
                  </span>
                  <span>
                    <b className="block font-semibold">Add another child</b>
                    <span className="text-sm text-reward">
                      {n === 1 ? "Add a 2nd child and save 10%" : n === 2 ? "Add a 3rd child and save 15%" : "Family reward: 15% off every child"}
                    </span>
                  </span>
                </button>
              )}
            </div>
            <div className="order-first md:sticky md:top-36 md:order-none">
              <RewardBox refEl={rewardRef} rate={q.rate} discount={q.discount} count={n} />
            </div>
          </section>
        )}

        {step === 3 && season && period && shift && q && (
          <section className="grid gap-6 md:grid-cols-[1.15fr_.85fr] md:items-start">
            <div className="grid gap-6">
              <Head
                title="Check and confirm"
                text={`${season.name} ${season.year} · ${period.label} · first lesson ${formatDay(firstClassDate(season.id, period.id)!, { weekday: "short", day: "numeric", month: "short" })}`}
              />
              <Card className="bg-card/80 px-4">
                <div className="divide-y">
                  {kids.map((k, i) => {
                    const g = kidGroup(k, i)!;
                    const slot = classes?.find((c) => c.id === g.id);
                    return (
                      <Line key={k.key} left={<Who name={k.name.trim()} sub={`${g.name} · ${gradeLabel(k.grade!)} · ${slot?.start}–${slot?.end}`} />} right={kd(q.unit)} />
                    );
                  })}
                  <Line left="Subtotal" right={kd(q.subtotal)} />
                  {q.rate > 0 && <Line className="font-semibold text-reward" left={`Family reward (${n} children, −${q.rate * 100}%)`} right={`−${kd(q.discount)}`} />}
                  <Line className="text-xl font-bold" left="Total" right={kd(q.total)} />
                </div>
                <Button variant="link" className="h-9 w-fit px-0" onClick={() => go(2)}>
                  Change children
                </Button>
              </Card>
              <div className="grid gap-4">
                <Head title="Your details" text="So the coach can reach you. No account needed." small />
                <ParentForm parent={parent} errors={showErrors ? parentErrors() : {}} onChange={(p) => { setParent(p); setServerErrors({}); }} />
              </div>
            </div>
            <div className="order-first md:sticky md:top-36 md:order-none">
              <RewardBox rate={q.rate} discount={q.discount} count={n} done />
            </div>
          </section>
        )}

        {step === 4 && enrollment && (
          <section className="grid gap-6 md:grid-cols-[1.15fr_.85fr] md:items-start">
            <div className="grid gap-5">
              <Card className="gap-2 bg-card/80 px-4">
                <span className="text-sm text-muted-foreground">
                  Total for {enrollment.children.length} child{enrollment.children.length > 1 ? "ren" : ""} · {season?.name} {season?.year}
                </span>
                <b className="text-5xl font-bold tracking-tight tabular-nums">{kd(enrollment.total)}</b>
                {enrollment.rate > 0 && (
                  <Badge className="h-6 w-fit bg-reward text-reward-foreground">
                    Family reward −{enrollment.rate * 100}% · you save {kd(enrollment.discount)}
                  </Badge>
                )}
                <p className="text-sm text-muted-foreground">
                  We’re holding {enrollment.children.map((c) => c.name).join(" & ")}’s spots for 10 minutes.
                </p>
              </Card>
              {payError && (
                <Alert id="pay-error" variant="destructive" className="shake border-destructive/50 bg-destructive/10 p-4" role="alert">
                  <AlertCircle />
                  <AlertTitle className="text-base">Payment didn’t go through</AlertTitle>
                  <AlertDescription>{payError}</AlertDescription>
                </Alert>
              )}
              <div className="grid gap-4">
                <Head title="Card details" small />
                <Field id="cnum" label="Card number" error={payErrors.number}>
                  <Input
                    id="cnum"
                    inputMode="numeric"
                    autoComplete="cc-number"
                    className="h-12 text-base tabular-nums"
                    value={card.number}
                    aria-invalid={!!payErrors.number}
                    onChange={(e) => setCard({ ...card, number: e.target.value.replace(/\D/g, "").slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 ") })}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field id="cexp" label="Expiry" error={payErrors.exp}>
                    <Input
                      id="cexp"
                      inputMode="numeric"
                      autoComplete="cc-exp"
                      placeholder="MM/YY"
                      className="h-12 text-base tabular-nums"
                      value={card.exp}
                      aria-invalid={!!payErrors.exp}
                      onChange={(e) => {
                        let v = e.target.value.replace(/\D/g, "").slice(0, 4);
                        if (v.length > 2) v = `${v.slice(0, 2)}/${v.slice(2)}`;
                        setCard({ ...card, exp: v });
                      }}
                    />
                  </Field>
                  <Field id="ccvc" label="CVC" error={payErrors.cvc}>
                    <Input
                      id="ccvc"
                      inputMode="numeric"
                      autoComplete="cc-csc"
                      className="h-12 text-base tabular-nums"
                      value={card.cvc}
                      aria-invalid={!!payErrors.cvc}
                      onChange={(e) => setCard({ ...card, cvc: e.target.value.replace(/\D/g, "").slice(0, 4) })}
                    />
                  </Field>
                </div>
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Lock className="size-4" /> Secure payment. The club never stores your card.
                </p>
                <Alert className="bg-card/60 p-4 text-muted-foreground">
                  <AlertCircle />
                  <AlertDescription>
                    Demo payments: no real money is taken. To see a declined payment, use card 4000 0000 0000 0002.
                  </AlertDescription>
                </Alert>
              </div>
            </div>
            <Card className="bg-card/80 px-4">
              <div className="divide-y">
                {enrollment.children.map((c) => (
                  <Line key={c.name + c.groupId} left={<Who name={c.name} sub={`${GROUPS.find((g) => g.id === c.groupId)?.name} · ${c.start}–${c.end}`} />} right={kd(enrollment.unit)} />
                ))}
                {enrollment.rate > 0 && <Line className="font-semibold text-reward" left="Family reward" right={`−${kd(enrollment.discount)}`} />}
                <Line className="text-xl font-bold" left="Total" right={kd(enrollment.total)} />
              </div>
            </Card>
          </section>
        )}
      </main>

      {bar && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center gap-4 px-[max(16px,env(safe-area-inset-left))] py-3">
            {bar.summary && <div className="min-w-0 flex-1 text-[13px] leading-tight text-muted-foreground">{bar.summary}</div>}
            <Button
              onClick={bar.onClick}
              disabled={bar.wait}
              className={cn("h-12 gap-2 px-6 text-base font-semibold shadow-[0_6px_22px] shadow-primary/30", !bar.summary && "flex-1")}
            >
              {bar.wait && <Loader2 className="animate-spin" />}
              {bar.label}
              {!bar.wait && <ArrowRight />}
            </Button>
          </div>
        </div>
      )}

      <Sheet open={!!fullSheet} onOpenChange={(open) => !open && setFullSheet(null)}>
        <SheetContent side="bottom" className="mx-auto max-h-[85vh] max-w-xl rounded-t-2xl pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <SheetHeader>
            <SheetTitle className="text-lg">{fullSheet?.groupName} is full at this time</SheetTitle>
            <SheetDescription>These times still have room for {fullSheet?.groupName}:</SheetDescription>
          </SheetHeader>
          <div className="grid gap-2.5 px-4">
            {fullSheet?.options === null ? (
              [0, 1].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)
            ) : fullSheet?.options?.length ? (
              fullSheet.options.map((o) => (
                <button
                  key={o.periodId + o.shiftId}
                  type="button"
                  onClick={() => switchTo(o)}
                  className="flex items-center justify-between gap-3 rounded-xl border bg-card p-4 text-left transition hover:border-primary/60"
                >
                  <span>
                    <b className="block font-semibold tabular-nums">
                      {findPeriod(o.periodId)?.label} · {o.slot.start}
                    </b>
                    <span className="text-sm text-muted-foreground">
                      {findShift(o.shiftId)?.label} · {o.slot.spots} spots left
                    </span>
                  </span>
                  <span className="grid size-9 place-items-center rounded-lg bg-secondary">
                    <ArrowRight className="size-4" />
                  </span>
                </button>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No other times have room this season.</p>
            )}
            <Button
              variant="outline"
              className="mt-1 h-12 text-base"
              onClick={() => {
                toast.success(`You’re on the waitlist for ${fullSheet?.groupName}. We’ll text you if a spot opens.`);
                setFullSheet(null);
              }}
            >
              Join the waitlist for this time instead
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

// ---------- pieces ----------

function nudge(id?: string) {
  requestAnimationFrame(() => {
    const el = id ? document.getElementById(id) : document.querySelector<HTMLElement>("[data-invalid=true]");
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.classList.remove("shake");
    void el.offsetWidth;
    el.classList.add("shake");
    el.querySelector<HTMLElement>("input,textarea")?.focus({ preventScroll: true });
  });
}

function Head({ title, text, eyebrow, small }: { title: string; text?: string; eyebrow?: string; small?: boolean }) {
  return (
    <div className="grid gap-1">
      {eyebrow && <span className="text-sm font-medium text-primary">{eyebrow}</span>}
      {small ? <h3 className="text-lg font-semibold">{title}</h3> : <h2 className="font-display text-3xl font-semibold">{title}</h2>}
      {text && <p className="text-[15px] text-muted-foreground">{text}</p>}
    </div>
  );
}

function Chip({ className, ...props }: React.ComponentProps<typeof Toggle>) {
  return (
    <Toggle
      variant="outline"
      className={cn(
        "h-11 bg-background/60 px-4 text-[15px] aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:font-semibold aria-pressed:text-primary-foreground hover:aria-pressed:bg-primary/90",
        className,
      )}
      {...props}
    />
  );
}

function EmptyState({ icon, title, text, action }: { icon: React.ReactNode; title?: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="grid justify-items-start gap-2 rounded-xl border border-dashed bg-card/50 p-5">
      <span className="grid size-11 place-items-center rounded-full bg-muted text-primary [&_svg]:size-5">{icon}</span>
      {title && <h3 className="font-semibold">{title}</h3>}
      <p className="text-[15px] text-muted-foreground">{text}</p>
      {action}
    </div>
  );
}

function Field({ id, label, optional, error, children }: { id: string; label: string; optional?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2" data-invalid={!!error}>
      <Label htmlFor={id} className={cn("text-sm", error && "text-destructive")}>
        {label} {optional && <span className="font-normal text-muted-foreground">{optional}</span>}
      </Label>
      {children}
      {error && <p className="text-[13px] font-medium text-destructive">{error}</p>}
    </div>
  );
}

function KidCard({
  kid,
  index,
  count,
  group,
  slot,
  errors,
  onChange,
  onRemove,
  onSeeOtherTimes,
}: {
  kid: Kid;
  index: number;
  count: number;
  group?: (typeof GROUPS)[number];
  slot?: ClassSlot;
  errors: Record<string, string>;
  onChange: (patch: Partial<Kid>) => void;
  onRemove: () => void;
  onSeeOtherTimes: (groupId: string) => void;
}) {
  const e = (f: string) => errors[`children.${index}.${f}`];
  const label = kid.name.trim() || `Child ${index + 1}`;
  const groupError = e("group");
  return (
    <Card className="gap-4 bg-card/80 px-4">
      <div className="flex items-center gap-3">
        <span className="grid size-10 flex-none place-items-center rounded-full bg-primary font-bold text-primary-foreground">
          {(kid.name.trim()[0] ?? String(index + 1)).toUpperCase()}
        </span>
        <h3 className="min-w-0 flex-1 text-lg font-semibold break-words">{label}</h3>
        {count > 1 && (
          <Button variant="outline" size="icon" className="size-9 text-muted-foreground" onClick={onRemove} aria-label={`Remove ${label}`}>
            <X />
          </Button>
        )}
      </div>
      <Field id={`kname-${index}`} label="First name" error={e("name")}>
        <Input
          id={`kname-${index}`}
          className="h-12 text-base"
          placeholder="e.g. Lina"
          autoComplete="off"
          autoCapitalize="words"
          enterKeyHint="next"
          value={kid.name}
          aria-invalid={!!e("name")}
          onChange={(ev) => onChange({ name: ev.target.value })}
        />
      </Field>
      <div className="grid gap-2" data-invalid={!!e("grade")}>
        <span className={cn("text-sm font-medium", e("grade") && "text-destructive")} id={`kgrade-${index}`}>
          School grade
        </span>
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-labelledby={`kgrade-${index}`}>
          {GRADES.map((g) => (
            <Chip key={g.id} pressed={kid.grade === g.id} onPressedChange={() => onChange({ grade: g.id })} className="h-10 flex-none px-3.5 text-sm">
              {g.label}
            </Chip>
          ))}
        </div>
        {e("grade") && <p className="text-[13px] font-medium text-destructive">{e("grade")}</p>}
      </div>
      <div
        data-invalid={!!groupError}
        className={cn("flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg bg-muted/60 px-3.5 py-2.5 text-sm", groupError && "bg-destructive/10 ring-1 ring-destructive/50")}
      >
        {group ? (
          <>
            <span className="text-muted-foreground">Group</span>
            <b className="text-base font-semibold">{group.name}</b>
            {slot && <span className="text-muted-foreground tabular-nums">{slot.start}–{slot.end}</span>}
            {groupError && (
              <span className="basis-full text-destructive">
                {groupError}{" "}
                <Button variant="link" className="h-auto p-0 text-primary" onClick={() => onSeeOtherTimes(group.id)}>
                  See other times
                </Button>
              </span>
            )}
          </>
        ) : (
          <span className="text-muted-foreground">Pick a grade and we’ll choose the group.</span>
        )}
      </div>
      <details className="group/more" open={!!(kid.school || kid.health) || undefined}>
        <summary className="cursor-pointer list-none py-1 text-sm font-medium text-primary [&::-webkit-details-marker]:hidden">
          <span className="group-open/more:hidden">+ </span>
          <span className="hidden group-open/more:inline">− </span>
          School and health notes (optional)
        </summary>
        <div className="grid gap-3 pt-2">
          <Field id={`kschool-${index}`} label="School" optional="optional" error={e("school")}>
            <Input id={`kschool-${index}`} className="h-12 text-base" placeholder="e.g. Al Bayan School" value={kid.school} onChange={(ev) => onChange({ school: ev.target.value })} />
          </Field>
          <Field id={`khealth-${index}`} label="Anything the coach should know?" optional="optional" error={e("health")}>
            <Textarea
              id={`khealth-${index}`}
              className="min-h-20 text-base"
              placeholder="e.g. mild asthma, afraid of deep water"
              value={kid.health}
              onChange={(ev) => onChange({ health: ev.target.value })}
            />
          </Field>
        </div>
      </details>
    </Card>
  );
}

function ParentForm({ parent, errors, onChange }: { parent: Parent; errors: Record<string, string>; onChange: (p: Parent) => void }) {
  return (
    <div className="grid gap-4">
      <Field id="pname" label="Your name" error={errors["parent.name"]}>
        <Input id="pname" className="h-12 text-base" autoComplete="name" placeholder="e.g. Sara Al-Ahmad" value={parent.name} aria-invalid={!!errors["parent.name"]} onChange={(e) => onChange({ ...parent, name: e.target.value })} />
      </Field>
      <Field id="pmobile" label="Mobile" error={errors["parent.mobile"]}>
        <Input id="pmobile" className="h-12 text-base tabular-nums" inputMode="tel" autoComplete="tel" placeholder="+965 9876 5432" value={parent.mobile} aria-invalid={!!errors["parent.mobile"]} onChange={(e) => onChange({ ...parent, mobile: e.target.value })} />
      </Field>
      <Field id="pemail" label="Email" optional="optional, for the receipt" error={errors["parent.email"]}>
        <Input id="pemail" className="h-12 text-base" inputMode="email" autoComplete="email" placeholder="you@example.com" value={parent.email} aria-invalid={!!errors["parent.email"]} onChange={(e) => onChange({ ...parent, email: e.target.value })} />
      </Field>
    </div>
  );
}

function RewardBox({ rate, discount, count, done, refEl }: { rate: number; discount: number; count: number; done?: boolean; refEl?: React.Ref<HTMLDivElement> }) {
  if (!rate)
    return (
      <div ref={refEl} className="flex items-center gap-4 rounded-xl border border-reward/40 bg-reward/10 p-4 text-[15px]">
        <span className="grid size-12 flex-none place-items-center rounded-full bg-reward text-sm font-bold text-reward-foreground">−10%</span>
        <p>
          Enrolling a brother or sister? <b className="text-reward">2 children save 10%</b> and <b className="text-reward">3 or more save 15%</b>.
        </p>
      </div>
    );
  return (
    <div className="grid gap-2">
      <div ref={refEl} className="flex items-center gap-4 rounded-xl bg-reward p-4 text-[15px] text-reward-foreground">
        <span className="grid size-13 flex-none place-items-center rounded-full bg-reward-foreground text-base font-bold text-reward">−{rate * 100}%</span>
        <p>
          <b className="block text-lg leading-tight">{done ? `You save ${kd(discount)}` : "Family reward unlocked"}</b>
          {done ? `Family reward for ${count} children is already taken off.` : `${count} children, so you save ${kd(discount)}. We take it off before you pay.`}
        </p>
      </div>
      {!done && count === 2 && <p className="text-sm text-reward">Add one more child to get 15% off.</p>}
    </div>
  );
}

function Line({ left, right, className }: { left: React.ReactNode; right: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-3 py-2.5 text-[15px]", className)}>
      <span className="min-w-0">{left}</span>
      <span className="whitespace-nowrap tabular-nums">{right}</span>
    </div>
  );
}

function Who({ name, sub }: { name: string; sub: string }) {
  return (
    <span className="grid">
      <b className="font-semibold">{name}</b>
      <small className="text-[13px] text-muted-foreground">{sub}</small>
    </span>
  );
}
