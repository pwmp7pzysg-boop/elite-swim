import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { EnrollWizard } from "./enroll-wizard";

export const metadata: Metadata = { title: "Enroll" };

export default function EnrollPage() {
  return (
    <Suspense fallback={<WizardSkeleton />}>
      <EnrollWizard />
    </Suspense>
  );
}

function WizardSkeleton() {
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-4 px-4 py-8" aria-busy="true">
      <Skeleton className="h-8 w-56" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-48 rounded-xl" />
        ))}
      </div>
    </div>
  );
}
