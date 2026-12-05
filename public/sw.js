/* Service worker (5/12/2026) — รับโนติบนมือถือ (Web Push) ของ Buriram NAYOO
 * - push: แสดงโนติ + ตั้งตัวเลขบนไอคอนแอป (จำนวนที่ยังไม่อ่าน)
 * - กดโนติ: เปิดหน้ารายการนั้น (ใช้หน้าต่างแอปที่เปิดอยู่ถ้ามี) และนับว่าอ่านแล้ว
 * ไม่เก็บ cache หน้าเว็บ — เว็บทำงานเหมือนเดิมทุกอย่าง */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: e.data ? e.data.text() : "" }; }
  const title = d.title || "Buriram NAYOO";
  const jobs = [self.registration.showNotification(title, {
    body: d.body || "",
    icon: "/icon.png",
    badge: "/icon.png",
    tag: d.tag || undefined,
    data: { href: d.href || "/", id: d.id || "" },
  })];
  if (typeof d.badge === "number" && self.navigator && "setAppBadge" in self.navigator) {
    jobs.push((d.badge > 0 ? self.navigator.setAppBadge(d.badge) : self.navigator.clearAppBadge()).catch(() => {}));
  }
  e.waitUntil(Promise.all(jobs));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const { href = "/", id = "" } = e.notification.data || {};
  const url = new URL(href, self.location.origin).href;
  e.waitUntil((async () => {
    if (id) await fetch("/api/notifications", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "read", ids: [id] }) }).catch(() => {});
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const w = wins.find((c) => new URL(c.url).origin === self.location.origin);
    if (w) { await w.focus(); try { await w.navigate(url); } catch { w.postMessage({ type: "open", href }); } return; }
    await self.clients.openWindow(url);
  })());
});
