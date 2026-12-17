"use client";

import type { ReactNode } from "react";
import { SessionProvider } from "next-auth/react";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeCustomizerProvider } from "@/components/theme-customizer";
import { Toaster } from "@/components/ui/sonner";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <ThemeProvider
        attribute="class"
        defaultTheme="dark"
        enableSystem
        disableTransitionOnChange
      >
        <ThemeCustomizerProvider>
          {children}
          <Toaster richColors position="top-right" />
        </ThemeCustomizerProvider>
      </ThemeProvider>
    </SessionProvider>
  );
}
