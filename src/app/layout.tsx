import type { Metadata, Viewport } from "next";
import { Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { Providers } from "@/components/providers";

// Two weights only: regular (400) + bold (700). font-medium resolves to regular, font-semibold to bold.
// The files are Apple's SF Pro and are not in the repo. Put them in public/fonts (see README);
// without them, Apple devices use their built-in SF Pro and others the system font.
const sfFaces = [["400", "regular", "Regular"], ["700", "bold", "Bold"]]
  .map(([weight, file, local]) => `@font-face{font-family:"TYD SF";font-weight:${weight};font-display:swap;src:local("SF Pro Display ${local}"),url("/fonts/sf-pro-display-${file}.otf") format("opentype")}`)
  .join("");
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "trackyourdream", template: "%s · trackyourdream" },
  description: "A to-do app run by Hiro, your personal agent.",
  applicationName: "trackyourdream",
  verification: { google: "f1GNIdYwDclyT2TBLsmodFoAnLQ6rRMih0SHRAliEvI" },
};

export const viewport: Viewport = {
  themeColor: "#fafaf9",
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={mono.variable}>
      <body>
        <style dangerouslySetInnerHTML={{ __html: sfFaces }} />
        <Providers>{children}</Providers>
        <Analytics />
      </body>
    </html>
  );
}
