import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";

const sans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex-sans" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-plex-mono" });

export const metadata: Metadata = {
  title: { default: "E3S Teacher Studio", template: "%s · E3S Teacher Studio" },
  description: "Plan lessons, review handwritten answers and run a virtual science lab.",
  robots: { index: false },
};
export const viewport: Viewport = { themeColor: "#14171a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-NG" className={`${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
