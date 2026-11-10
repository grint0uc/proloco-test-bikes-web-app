import type { Metadata, Viewport } from "next";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-ext-700.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/ibm-plex-mono/latin-ext-500.css";
import "@fontsource-variable/inter/wght.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Testna kolesa · Proloco Trade × SCOTT", template: "%s · Proloco Trade × SCOTT" },
  description: "Rezervacija testnih koles SCOTT in opreme za dogodke za trgovce SKM.",
  icons: { icon: "/brand/mark-turkiz.svg" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#003e51" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="sl">
      <body>{children}</body>
    </html>
  );
}
