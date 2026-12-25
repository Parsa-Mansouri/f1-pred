import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { ToastProvider } from "@/components/ui/Toast";
import "./globals.css";

/** One family. A touch wider for titles, normal width for everything else. */
const archivo = Archivo({
  variable: "--font-archivo",
  axes: ["wdth"],
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: { default: "P22 with Parsa and Amir", template: "%s | P22" },
  description: "Two cousins, one season of race predictions.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "P22", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#10151b",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={archivo.variable}>
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
