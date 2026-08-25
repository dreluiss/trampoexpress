"use client";

import { SessionProvider } from "next-auth/react";
import { ThemeProvider } from "next-themes";
import { ReactQueryProvider } from "./react-query-provider";
import { TRPCReactProvider } from "./trpc-provider";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
      >
        <ReactQueryProvider>
          <TRPCReactProvider>{children}</TRPCReactProvider>
        </ReactQueryProvider>
      </ThemeProvider>
    </SessionProvider>
  );
}
