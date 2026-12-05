import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Buriram NAYOO Marketing Dashboard",
  // เปิดจากไอคอนหน้าจอโฮมแบบแอปเต็มจอ (5/12/2026) — iPhone ต้องเปิดแบบนี้ถึงจะรับโนติได้
  appleWebApp: { capable: true, title: "NAYOO", statusBarStyle: "default" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
