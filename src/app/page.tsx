import Link from "next/link";
import { ArrowRight, Check, Clock, ShieldCheck, Users, Waves } from "lucide-react";
import { PoolHero } from "@/components/pool-hero";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { SiteFooter } from "@/components/site-footer";
import { GROUPS, SEASONS, gradeLabel } from "@/lib/catalog";
import { kd, quote } from "@/lib/pricing";
import { formatDay } from "@/lib/dates";
import { cn } from "@/lib/utils";

const STEPS = [
  { title: "Pick a season", text: "Winter, Spring or Summer." },
  { title: "Choose a time", text: "The days, the time and a group." },
  { title: "Add your children", text: "A first name and a school grade." },
  { title: "Get the family reward", text: "10% off for 2 children, 15% for 3 or more." },
  { title: "Pay and you’re in", text: "You get a booking number and a text message." },
];

const FAQ = [
  { q: "What should my child bring?", a: "A swimsuit, a swim cap, goggles, a towel and a water bottle." },
  { q: "How do groups work?", a: "Groups go by school grade, so friends from the same class swim together. You don’t need to know their level." },
  { q: "Can I enroll more than one child?", a: "Yes. Add each child in the same booking and the family reward is taken off before you pay." },
  { q: "Do I need an account?", a: "No. Your name and mobile number are enough. We text you the booking number." },
];

export default function Home() {
  const open = SEASONS.find((s) => s.status === "open")!;
  return (
    <>
      <main>
        {/* hero */}
        <section className="relative h-[clamp(400px,62vh,580px)] overflow-hidden border-b bg-[linear-gradient(180deg,hsl(208_85%_40%),hsl(214_85%_26%)_45%,hsl(218_85%_14%))]">
          <PoolHero />
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,transparent_30%,hsl(222_84%_5%/0.92)_100%)]" />
          <div className="pointer-events-none absolute inset-x-0 bottom-6 z-[2]">
            <div className="mx-auto grid max-w-6xl justify-items-start gap-3 px-[max(16px,env(safe-area-inset-left))]">
              <Badge variant="outline" className="h-6 border-primary/40 bg-background/60 px-2.5 text-primary backdrop-blur">
                {open.name} {open.year} enrolment is open
              </Badge>
              <h1 className="max-w-[14ch] font-display text-[clamp(36px,8.5vw,60px)] leading-[1.03] font-semibold">
                Swim classes your kids <span className="text-primary">will love</span>
              </h1>
              <p className="max-w-[36ch] text-base text-[hsl(210_40%_90%)] sm:text-lg">
                Small groups by school grade, friendly coaches and a heated pool. Sign up in about a minute.
              </p>
              <div className="pointer-events-auto flex flex-wrap gap-2.5">
                <Link href="/enroll" className={buttonVariants({ className: "h-12 gap-2 px-6 text-base font-semibold shadow-[0_6px_22px] shadow-primary/30" })}>
                  Enroll your child <ArrowRight />
                </Link>
                <Link href="#seasons" className={buttonVariants({ variant: "outline", className: "h-12 bg-background/60 px-5 text-base backdrop-blur" })}>
                  See seasons
                </Link>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-[max(16px,env(safe-area-inset-left))]">
          {/* reward teaser */}
          <div className="mt-6 flex items-center gap-4 rounded-xl border border-reward/40 bg-reward/10 p-4 text-[15px]">
            <span className="grid size-12 flex-none place-items-center rounded-full bg-reward text-sm font-bold text-reward-foreground">−15%</span>
            <p>
              Bringing brothers and sisters? <b className="text-reward">2 children save 10%</b>, <b className="text-reward">3 or more save 15%</b>. We take it off for you.
            </p>
          </div>

          {/* seasons */}
          <section id="seasons" className="grid gap-5 pt-14">
            <SectionHead title="Choose a season" text="Each season has two lessons a week. Tap one to pick your days and time." />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {SEASONS.map((s) => {
                const closed = s.status !== "open";
                const body = (
                  <Card className={cn("h-full gap-4 bg-card/80 backdrop-blur transition-[box-shadow,transform]", closed ? "opacity-60" : "group-hover:ring-primary/60 group-active:scale-[.99]")}>
                    <CardHeader>
                      <CardTitle className="font-display text-2xl font-semibold">
                        {s.name} {s.year}
                      </CardTitle>
                      <CardDescription>
                        {formatDay(s.start)} – {formatDay(s.end)}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-3">
                      <p className="text-2xl font-bold tracking-tight">
                        {kd(s.price)} <span className="text-sm font-normal text-muted-foreground">per child</span>
                      </p>
                      <ul className="grid gap-1.5 text-muted-foreground">
                        <Tick>{s.weeks} weeks · {s.perWeek} lessons a week</Tick>
                        <Tick>Ages 3–12 in small groups</Tick>
                        {s.note && <Tick>{s.note}</Tick>}
                      </ul>
                    </CardContent>
                    <CardFooter className="mt-auto justify-between border-t bg-transparent">
                      {closed ? <Badge variant="secondary">In progress · closed</Badge> : <Badge className="bg-success/15 text-success">Open for enrolment</Badge>}
                      {!closed && (
                        <span className="grid size-9 place-items-center rounded-lg bg-secondary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                          <ArrowRight className="size-4" />
                        </span>
                      )}
                    </CardFooter>
                  </Card>
                );
                return closed ? (
                  <div key={s.id} aria-disabled="true">{body}</div>
                ) : (
                  <Link key={s.id} href={`/enroll?season=${s.id}`} className="group rounded-xl" aria-label={`Enroll for ${s.name} ${s.year}`}>
                    {body}
                  </Link>
                );
              })}
            </div>
          </section>

          {/* groups */}
          <section id="groups" className="grid gap-5 pt-16">
            <SectionHead title="Groups by school grade" text="Your child joins the group for their grade. Every lesson has a coach in the water." />
            <div className="grid gap-4 md:grid-cols-3">
              {GROUPS.map((g) => (
                <Card key={g.id} className="bg-card/80 backdrop-blur">
                  <CardHeader>
                    <CardTitle className="font-display text-2xl font-semibold">{g.name}</CardTitle>
                    <CardDescription>
                      Ages {g.ages} · {g.grades.map(gradeLabel).join(", ")}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-2 text-muted-foreground">
                    <p className="flex items-center gap-2"><Waves className="size-4 text-primary" />{g.level}</p>
                    <p className="flex items-center gap-2"><Clock className="size-4 text-primary" />{g.len}-minute lessons</p>
                    <p className="flex items-center gap-2"><Users className="size-4 text-primary" />Up to {g.cap} swimmers, {g.ratio}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>

          {/* how it works */}
          <section className="grid gap-5 pt-16">
            <SectionHead title="Enrolling takes five short steps" text="No account, no paperwork. Most parents finish in about a minute." />
            <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {STEPS.map((s, i) => (
                <li key={s.title} className="flex gap-3 rounded-xl border bg-card/60 p-4 lg:flex-col">
                  <span className="grid size-8 flex-none place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{i + 1}</span>
                  <span>
                    <b className="block font-semibold">{s.title}</b>
                    <span className="text-sm text-muted-foreground">{s.text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          {/* family reward */}
          <section id="reward" className="grid gap-6 pt-16 md:grid-cols-[1.1fr_.9fr] md:items-center">
            <div className="grid gap-3">
              <h2 className="font-display text-3xl font-semibold sm:text-4xl">The family reward</h2>
              <p className="max-w-[46ch] text-muted-foreground">
                Siblings swim for less. Add every child to one booking and the discount comes off automatically, before you pay. Here is {open.name} {open.year} at {kd(open.price)} per child.
              </p>
            </div>
            <Card className="gap-0 bg-reward py-0 text-reward-foreground ring-0">
              {[1, 2, 3].map((n) => {
                const q = quote(open.id, n);
                return (
                  <div key={n} className="flex items-center justify-between gap-3 border-b border-reward-foreground/15 px-5 py-4 last:border-0">
                    <span className="font-semibold">{n === 3 ? "3 children or more" : n === 1 ? "1 child" : "2 children"}</span>
                    <span className="text-right">
                      <b className="block text-xl tabular-nums">{kd(q.total)}</b>
                      <span className="text-sm">{q.rate ? `You save ${kd(q.discount)} (${q.rate * 100}%)` : "Full price"}</span>
                    </span>
                  </div>
                );
              })}
            </Card>
          </section>

          {/* safety + FAQ */}
          <section id="safety" className="grid gap-5 pt-16 pb-8">
            <SectionHead title="Questions parents ask" text="Short answers. Call the club if you need more." />
            <div className="grid gap-3 md:grid-cols-2">
              {FAQ.map((f) => (
                <div key={f.q} className="rounded-xl border bg-card/60 p-4">
                  <p className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-4 text-primary" />{f.q}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{f.a}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 flex flex-col items-start gap-4 rounded-2xl border border-primary/40 bg-primary/10 p-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-2xl font-semibold">Ready to swim?</h2>
                <p className="text-muted-foreground">Spots in each group are limited, so book early.</p>
              </div>
              <Link href="/enroll" className={buttonVariants({ className: "h-12 gap-2 px-6 text-base font-semibold" })}>
                Enroll your child <ArrowRight />
              </Link>
            </div>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

function SectionHead({ title, text }: { title: string; text: string }) {
  return (
    <div className="grid gap-1">
      <h2 className="font-display text-3xl font-semibold sm:text-4xl">{title}</h2>
      <p className="text-muted-foreground">{text}</p>
    </div>
  );
}

function Tick({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      <Check className="size-4 flex-none text-primary" />
      {children}
    </li>
  );
}
