import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Bricolage_Grotesque } from "next/font/google";
import { ConvexClerkProvider } from "@/components/ConvexClerkProvider";
import "./globals.css";

const bricolage = Bricolage_Grotesque({ variable: "--font-bricolage", subsets: ["latin"] });
const atkinson = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson",
  subsets: ["latin"],
  adjustFontFallback: false, // Next.js has no fallback metrics for this font.
});

export const metadata: Metadata = {
  title: { default: "LendLoop: borrow what you need, lend what you don’t", template: "%s | LendLoop" },
  description: "A tool board for your neighborhood. Borrow what you need. Lend what you don’t.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#1f4e79" },
    { media: "(prefers-color-scheme: dark)", color: "#1a3d60" },
  ],
};

const clerkAppearance = {
  variables: {
    colorPrimary: "var(--color-action)",
    colorPrimaryForeground: "var(--color-on-action)",
    colorBackground: "var(--color-surface)",
    colorForeground: "var(--color-ink)",
    colorMutedForeground: "var(--color-muted)",
    colorNeutral: "var(--color-ink)",
    colorInput: "var(--color-surface)",
    colorInputForeground: "var(--color-ink)",
    fontFamily: "var(--font-sans)",
    borderRadius: "0.5rem",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${bricolage.variable} ${atkinson.variable} antialiased`}>
      <body className="min-h-dvh font-sans">
        <ClerkProvider
          appearance={clerkAppearance}
          localization={{ signIn: { start: { title: "Sign in to LendLoop" } } }}
        >
          <ConvexClerkProvider>{children}</ConvexClerkProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
