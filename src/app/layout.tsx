import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vicini — Comunità di quartiere",
  description:
    "Piattaforma sociale accessibile per anziani: eventi di quartiere su mappa ed elenco, domanda del giorno e organizzazione assistita con conferma esplicita.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="it">
      <body className="min-h-screen bg-[#FAF9F6] text-[#1A1A1A] text-[18px] leading-relaxed antialiased">
        {children}
      </body>
    </html>
  );
}
