"use client";

import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";
import { TipProvider } from "@/components/ui/tooltip";
import { AccentSync } from "@/components/app/accent-sync";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <TipProvider>
        <AccentSync />
        {children}
        <Toaster
          position="bottom-center"
          toastOptions={{
            style: {
              background: "var(--surface)",
              color: "var(--text)",
              border: "1px solid var(--border-strong)",
              fontSize: 13,
            },
          }}
        />
      </TipProvider>
    </ThemeProvider>
  );
}
