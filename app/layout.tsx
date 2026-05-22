import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TMS Client | Sign in",
  description: "Custom branded login and registration for the TMS client application",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
