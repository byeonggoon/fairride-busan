import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Geist_Mono } from "next/font/google";
import "./globals.css";
import { LangProvider } from "@/lib/i18n";

// 관광객이 흔들리는 차 안에서 읽는 화면: 글자 구분이 잘 되는 Atkinson Hyperlegible
const atkinson = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson",
  subsets: ["latin"],
  weight: "variable",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "FairRide Busan",
  description: "Taxi overcharge evidence for visitors to Busan, sealed on Solana.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f6fa" },
    { media: "(prefers-color-scheme: dark)", color: "#09121f" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${atkinson.variable} ${geistMono.variable} antialiased`}>
        <div aria-hidden className="busan-stripe no-print h-1 w-full" />
        <LangProvider>{children}</LangProvider>
      </body>
    </html>
  );
}
