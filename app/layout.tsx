import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "APOPHIS-99942 | NASA Deep Space Tracking Console",
  description: "Real-time orbital mechanics simulation for near-Earth asteroid 99942 Apophis",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
