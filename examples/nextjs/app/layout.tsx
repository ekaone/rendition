import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Rendition — Realtime Translation Demo",
  description: "OpenAI Realtime Translation via @ekaone/rendition",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "sans-serif", margin: 0 }}>{children}</body>
    </html>
  );
}
