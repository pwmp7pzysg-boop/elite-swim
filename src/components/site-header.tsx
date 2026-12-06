import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { LogoMark } from "@/components/logo";

const NAV = [
  { href: "/#seasons", label: "Seasons" },
  { href: "/#groups", label: "Groups" },
  { href: "/#reward", label: "Family reward" },
  { href: "/#safety", label: "Safety" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b bg-background/80 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-[max(16px,env(safe-area-inset-left))]">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <LogoMark />
          <span>
            Elite <span className="font-medium text-muted-foreground">Swim Club</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-5 text-sm text-muted-foreground md:flex" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="transition-colors hover:text-foreground">
              {n.label}
            </Link>
          ))}
        </nav>
        <Link href="/enroll" className={buttonVariants({ className: "ml-auto h-10 gap-1.5 px-4 text-sm font-semibold" })}>
          Enroll <ArrowRight />
        </Link>
      </div>
    </header>
  );
}
