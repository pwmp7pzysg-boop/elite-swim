import type { Metadata, Viewport } from "next";
import { Fredoka, Geist } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { SiteHeader } from "@/components/site-header";
import { Bubbles } from "@/components/bubbles";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const fredoka = Fredoka({ variable: "--font-fredoka", subsets: ["latin"], weight: ["500", "600"] });

export const metadata: Metadata = {
  title: { default: "Elite Swim Club", template: "%s · Elite Swim Club" },
  description: "Swim lessons for kids aged 3 to 12. Pick a season, a time and a group, and enroll in about a minute.",
};

export const viewport: Viewport = {
  themeColor: "#020817",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`dark ${geist.variable} ${fredoka.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <Bubbles />
        <SiteHeader />
        <div className="relative z-[1] flex flex-1 flex-col">{children}</div>
        {/* sits above the enrolment bar's main button on every screen size */}
        <Toaster theme="dark" position="bottom-center" offset={96} mobileOffset={{ bottom: 92 }} />
      </body>
    </html>
  );
}
