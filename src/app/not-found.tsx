import Link from "next/link";
import { Waves } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto grid w-full max-w-xl flex-1 content-center justify-items-center gap-4 px-4 py-20 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-muted text-primary">
        <Waves className="size-7" />
      </span>
      <h1 className="font-display text-3xl font-semibold">We couldn’t find that page</h1>
      <p className="text-muted-foreground">The link may be old, or the booking isn’t paid yet. Start again from the seasons.</p>
      <Link href="/enroll" className={buttonVariants({ className: "h-12 px-6 text-base font-semibold" })}>
        Choose a season
      </Link>
    </main>
  );
}
