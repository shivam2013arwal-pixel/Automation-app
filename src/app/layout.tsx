import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Auto Video Pilot — YouTube Automation Control Center",
  description: "Find Indian tech trends, render explainers, generate YouTube metadata, upload and schedule your channel pipeline.",
  applicationName: "Auto Video Pilot",
};

export const viewport: Viewport = {
  themeColor: "#080b0a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
