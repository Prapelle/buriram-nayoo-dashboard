"use client";
import { useCallback, useEffect, useState } from "react";

/**
 * ปุ่มเปิด / ปิด โนติบนเครื่องนี้ (Web Push, 5/12/2026) — อยู่ท้ายกล่องกระดิ่ง
 * - iPhone / iPad: ต้อง iOS 16.4+ และเปิดเว็บจากไอคอนบนหน้าจอโฮม (ใน Safari ปกติเปิดไม่ได้)
 * - การขออนุญาตต้องเกิดจากการกดปุ่มของผู้ใช้เท่านั้น
 */
type State = "loading" | "unsupported" | "ios-home" | "denied" | "off" | "on";

const fromB64u = (s: string) => {
  const t = s.replace(/-/g, "+").replace(/_/g, "/"), p = t + "=".repeat((4 - (t.length % 4)) % 4);
  return Uint8Array.from(atob(p), (c) => c.charCodeAt(0));
};
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

export async function registerSw() {
  if (!("serviceWorker" in navigator)) return null;
  try { return await navigator.serviceWorker.register("/sw.js", { scope: "/" }); } catch { return null; }
}

export function PushToggle() {
  const [st, setSt] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const check = useCallback(async () => {
    const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    if (!supported) { setSt(isIos() && !standalone() ? "ios-home" : "unsupported"); return; }
    if (Notification.permission === "denied") { setSt("denied"); return; }
    const reg = await registerSw();
    const sub = await reg?.pushManager.getSubscription();
    setSt(sub && Notification.permission === "granted" ? "on" : "off");
  }, []);
  useEffect(() => { void check(); }, [check]);

  const post = async (body: object) => {
    const r = await fetch("/api/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = (await r.json().catch(() => ({}))) as { error?: string; sent?: number };
    if (!r.ok) throw new Error(j.error || "ไม่สำเร็จ");
    return j;
  };

  const turnOn = async () => {
    setBusy(true); setMsg("");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { setSt(perm === "denied" ? "denied" : "off"); return; }
      const reg = await registerSw(); if (!reg) throw new Error("เครื่องนี้ไม่รองรับ");
      await navigator.serviceWorker.ready;
      const { publicKey } = (await (await fetch("/api/push", { cache: "no-store" })).json()) as { publicKey?: string };
      if (!publicKey) throw new Error("ต้องใช้ฐานข้อมูล D1");
      let sub = await reg.pushManager.getSubscription();
      // กุญแจของเซิร์ฟเวอร์เปลี่ยน → สมัครใหม่
      if (sub && sub.options.applicationServerKey && btoa(String.fromCharCode(...new Uint8Array(sub.options.applicationServerKey))) !== btoa(String.fromCharCode(...fromB64u(publicKey)))) { await sub.unsubscribe(); sub = null; }
      sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64u(publicKey) });
      await post({ action: "subscribe", sub: sub.toJSON() });
      setSt("on"); setMsg("เปิดแล้ว — กด \"ส่งทดสอบ\" เพื่อลองได้");
    } catch (e) { setMsg(e instanceof Error ? e.message : "เปิดไม่สำเร็จ"); }
    finally { setBusy(false); }
  };
  const turnOff = async () => {
    setBusy(true); setMsg("");
    try {
      const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
      if (sub) { await post({ action: "unsubscribe", endpoint: sub.endpoint }).catch(() => null); await sub.unsubscribe(); }
      setSt("off");
    } finally { setBusy(false); }
  };
  const test = async () => {
    setBusy(true); setMsg("");
    try { const j = await post({ action: "test" }); setMsg(j.sent ? "ส่งแล้ว รอสักครู่โนติจะเด้ง" : "ไม่พบเครื่องที่เปิดไว้ ลองปิดแล้วเปิดใหม่"); }
    catch (e) { setMsg(e instanceof Error ? e.message : "ส่งไม่สำเร็จ"); }
    finally { setBusy(false); }
  };

  if (st === "loading") return null;
  const btn = "rounded-full px-3 py-1 text-xs font-semibold disabled:opacity-50";
  return (
    <div className="border-t border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
      <div className="flex items-center gap-2">
        <span aria-hidden>📱</span>
        <span className="min-w-0 flex-1">
          {st === "on" ? "โนติบนเครื่องนี้: เปิดอยู่"
            : st === "off" ? "รับโนติบนเครื่องนี้ (มือถือ / คอม)"
            : st === "denied" ? "เครื่องนี้ปิดการแจ้งเตือนของเว็บไว้ — เปิดได้ในการตั้งค่าของเครื่อง / เบราว์เซอร์"
            : st === "ios-home" ? "iPhone: กดแชร์ → \"เพิ่มไปยังหน้าจอโฮม\" แล้วเปิดจากไอคอน จึงจะเปิดโนติได้ (iOS 16.4 ขึ้นไป)"
            : "เบราว์เซอร์นี้ไม่รองรับโนติ"}
        </span>
        {st === "off" && <button type="button" disabled={busy} onClick={turnOn} className={`${btn} bg-brand-600 text-white`}>เปิดแจ้งเตือน</button>}
        {st === "on" && <>
          <button type="button" disabled={busy} onClick={test} className={`${btn} border border-slate-300 bg-white text-slate-700`}>ส่งทดสอบ</button>
          <button type="button" disabled={busy} onClick={turnOff} className={`${btn} text-slate-500 underline`}>ปิด</button>
        </>}
      </div>
      {msg && <p className="mt-1 text-[11px] text-slate-500" role="status">{msg}</p>}
    </div>
  );
}
