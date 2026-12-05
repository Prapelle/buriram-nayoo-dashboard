import type { MetadataRoute } from "next";

// ไฟล์ manifest ของแอป (5/12/2026) — ให้ "เพิ่มไปยังหน้าจอโฮม" เปิดแบบแอปเต็มจอ และรับโนติบน iPhone ได้ (iOS 16.4+ ต้องมีไฟล์นี้)
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Buriram NAYOO",
    short_name: "NAYOO",
    description: "Buriram NAYOO Marketing Dashboard",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#1d4ed8",
    lang: "th",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
