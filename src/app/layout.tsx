import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { appUrl } from "@/lib/config";
import { getLocale } from "@/lib/locale";
import "./globals.css";

// Self-hosted fonts shared with the portfolio (SIL Open Font License).
const unbounded = localFont({
  src: "../fonts/unbounded-latin.woff2",
  weight: "200 900",
  variable: "--font-orbit-display",
  display: "swap",
});
const manrope = localFont({
  src: "../fonts/manrope-latin.woff2",
  weight: "200 800",
  variable: "--font-orbit-text",
  display: "swap",
});
const notoThai = localFont({
  src: "../fonts/noto-sans-thai-thai.woff2",
  weight: "100 900",
  variable: "--font-thai",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: { default: "jot · income & expenses", template: "%s · jot" },
  description: "Log income and expenses by sending a bank slip. Agent-ready via MCP.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#02040a" },
    { media: "(prefers-color-scheme: light)", color: "#eef2f9" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${unbounded.variable} ${manrope.variable} ${notoThai.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
          <TooltipProvider>{children}</TooltipProvider>
          <Toaster richColors position="top-center" />
        </ThemeProvider>
      </body>
    </html>
  );
}
