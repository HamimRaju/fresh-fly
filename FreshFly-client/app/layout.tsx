import type { Metadata } from "next";
import { DM_Sans, Instrument_Serif, Inter, Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { CartProvider } from "../src/lib/cart-provider";
import { Navbar } from "../src/components/layout/Navbar";
import { Footer } from "../src/components/layout/Footer";
import { Reveal } from "../src/components/common/Reveal";
import "./globals.css";

/* Source fonts (CSS variables consumed by @theme --font-* tokens). */
const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta-sans",
});
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});
const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
});
const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
});

/* oxlint-disable-next-line react/only-export-components -- Next.js metadata convention for layouts */
export const metadata: Metadata = {
  title: "Fresh Fly",
  description: "Fresh Fly — smart grocery marketplace. Fresh groceries from local stores, delivered to your door.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const fontVariables = `${plusJakartaSans.variable} ${inter.variable} ${dmSans.variable} ${instrumentSerif.variable}`;
  return (
    <html lang="en" className={`${fontVariables} scroll-smooth`}>
      <head>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200"
        />
      </head>
      <body className="min-h-screen bg-surface text-on-surface font-body antialiased">
        <CartProvider>
          <div className="flex min-h-screen flex-col">
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:shadow"
            >
              Skip to content
            </a>
            <Navbar />
            <main id="main-content" className="flex-1">
              <Reveal>{children}</Reveal>
            </main>
            <Footer />
          </div>
        </CartProvider>
      </body>
    </html>
  );
}
