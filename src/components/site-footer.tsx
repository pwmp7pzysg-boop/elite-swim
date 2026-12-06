import Link from "next/link";
import { LogoMark } from "@/components/logo";

export function SiteFooter() {
  return (
    <footer className="relative z-[1] mt-auto border-t bg-background/70">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-[max(16px,env(safe-area-inset-left))] py-8 pb-[calc(2rem+env(safe-area-inset-bottom))] text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2">
          <LogoMark className="size-5" /> Elite Swim Club · Swim lessons for kids aged 3–12
        </p>
        <nav className="flex gap-4" aria-label="Footer">
          <Link href="/enroll" className="hover:text-foreground">Enroll</Link>
          <Link href="/#reward" className="hover:text-foreground">Family reward</Link>
          <Link href="/admin" className="hover:text-foreground">Staff</Link>
        </nav>
      </div>
    </footer>
  );
}
