import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { SiteFooter } from "@/components/site-footer";
import { findGroup, findPeriod, findSeason } from "@/lib/catalog";
import { formatDay } from "@/lib/dates";
import { kd } from "@/lib/pricing";
import { getEnrollment } from "@/lib/server/enrollments";

export const metadata: Metadata = { title: "You’re enrolled" };

export default function ConfirmationPage({ params }: PageProps<"/enroll/confirmation/[id]">) {
  return (
    <>
      <main className="mx-auto w-full max-w-4xl flex-1 px-[max(16px,env(safe-area-inset-left))] pt-8 pb-12">
        <Suspense fallback={<ConfirmationSkeleton />}>
          <Confirmation params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function Confirmation({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await connection();
  const e = await getEnrollment(id);
  if (!e || e.status !== "paid") notFound();
  const season = findSeason(e.seasonId)!;
  const period = findPeriod(e.periodId)!;
  const mobile = `+965 ${e.parent.mobile.slice(0, 4)} ${e.parent.mobile.slice(4)}`;

  return (
    <div className="grid gap-8">
      <div className="grid justify-items-center gap-3 text-center">
        <span className="pop grid size-24 place-items-center rounded-full bg-success text-[hsl(160_80%_10%)] shadow-[0_0_0_10px_hsl(152_68%_55%/0.14),0_0_0_22px_hsl(152_68%_55%/0.06)]">
          <Check className="size-12" strokeWidth={3} />
        </span>
        <span className="text-sm font-medium text-success">Payment received</span>
        <h1 className="font-display text-[clamp(32px,8vw,44px)] font-semibold">You’re all set, {e.parent.name.split(" ")[0]}!</h1>
        <p className="max-w-[46ch] text-muted-foreground">
          {e.children.map((c) => c.name).join(" and ")} {e.children.length > 1 ? "are" : "is"} enrolled. We’ll text the details to {mobile}.
        </p>
        <span className="rounded-lg border bg-secondary px-4 py-1 text-xl font-semibold tracking-wider tabular-nums">{e.id}</span>
        <span className="text-[13px] text-muted-foreground">Your booking number</span>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="bg-card/80 px-4">
          <div>
            <span className="text-sm font-medium text-primary">First lesson</span>
            <h2 className="text-xl font-semibold">{formatDay(e.firstClass, { weekday: "long", day: "numeric", month: "long" })}</h2>
            <p className="text-sm text-muted-foreground">
              {season.name} {season.year} · every {period.label}
            </p>
          </div>
          <div className="divide-y">
            {e.children.map((c) => (
              <div key={c.name + c.groupId} className="flex items-center justify-between gap-3 py-2.5">
                <span>
                  <b className="block font-semibold">{c.name}</b>
                  <span className="text-[13px] text-muted-foreground">{findGroup(c.groupId)?.name}</span>
                </span>
                <span className="font-display text-xl font-semibold tabular-nums">{c.start}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card className="bg-card/80 px-4">
          <div className="divide-y text-[15px]">
            <Row left="Paid with card ending" right={e.cardLast4 ?? "—"} />
            {e.rate > 0 && <Row className="font-semibold text-reward" left="Family reward" right={`−${kd(e.discount)}`} />}
            <Row className="text-xl font-bold" left="Paid" right={kd(e.total)} />
          </div>
          <div className="grid gap-2">
            <h3 className="font-semibold">What to bring</h3>
            <div className="flex flex-wrap gap-2">
              {["Swimsuit", "Swim cap", "Goggles", "Towel", "Water bottle"].map((x) => (
                <Badge key={x} variant="secondary" className="h-7 px-3 text-sm">
                  {x}
                </Badge>
              ))}
            </div>
          </div>
        </Card>
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/" className={buttonVariants({ className: "h-12 px-6 text-base font-semibold" })}>
          Back to home
        </Link>
        <Link href="/enroll" className={buttonVariants({ variant: "outline", className: "h-12 px-6 text-base" })}>
          Enroll another child
        </Link>
      </div>
    </div>
  );
}

function Row({ left, right, className }: { left: string; right: string; className?: string }) {
  return (
    <div className={`flex justify-between gap-3 py-2.5 ${className ?? ""}`}>
      <span>{left}</span>
      <span className="tabular-nums">{right}</span>
    </div>
  );
}

function ConfirmationSkeleton() {
  return (
    <div className="grid justify-items-center gap-4" aria-busy="true">
      <Skeleton className="size-24 rounded-full" />
      <Skeleton className="h-10 w-72" />
      <Skeleton className="h-5 w-80" />
      <div className="grid w-full gap-4 md:grid-cols-2">
        <Skeleton className="h-56 rounded-xl" />
        <Skeleton className="h-56 rounded-xl" />
      </div>
    </div>
  );
}
