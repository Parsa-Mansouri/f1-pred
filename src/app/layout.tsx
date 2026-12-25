import type { Metadata, Viewport } from "next";
import { Archivo, Big_Shoulders, Public_Sans } from "next/font/google";
import { ToastProvider } from "@/components/ui/Toast";
import "./globals.css";

const display = Big_Shoulders({
  variable: "--font-big-shoulders",
  // The matching fallback is defined by hand in globals.css.
  adjustFontFallback: false,
  subsets: ["latin", "latin-ext"],
});

const sans = Public_Sans({
  variable: "--font-public-sans",
  subsets: ["latin", "latin-ext"],
});

/** The new look. One family: wide for titles and menus, normal width for everything else. */
const archivo = Archivo({
  variable: "--font-archivo",
  axes: ["wdth"],
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: { default: "P22 with Parsa and Amir", template: "%s | P22" },
  description: "Two cousins, one season of race predictions.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "P22", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f3f5f7",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${archivo.variable}`}>
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
