"use client";
/**
 * ช่องลิงก์ (22/12/2026): มีลิงก์แล้ว → แสดงเป็นลิงก์ กดครั้งเดียว = เปิดแท็บใหม่ · ดับเบิลคลิก (หรือปุ่ม ✎) = แก้ไข
 * ว่าง / ไม่ใช่ http(s) / กำลังแก้ → ช่องกรอกปกติ · ออกจากช่อง (blur) หรือกด Enter = กลับเป็นลิงก์
 */
import { useEffect, useRef, useState, type InputHTMLAttributes } from "react";

const isUrl = (v: string) => { try { const u = new URL(v.trim()); return u.protocol === "https:" || u.protocol === "http:"; } catch { return false; } };

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & { value: string; onChange: (v: string) => void; className?: string };
export function LinkInput({ value, onChange, className = "", disabled, ...rest }: Props) {
  const [editing, setEditing] = useState(false);
  const ref = useRef<HTMLInputElement>(null), timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => { if (editing) ref.current?.focus(); }, [editing]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  if (editing || !isUrl(value)) {
    return <input ref={ref} {...rest} disabled={disabled} value={value} onChange={(e) => onChange(e.target.value)} onBlur={(e) => { setEditing(false); rest.onBlur?.(e); }}
      onKeyDown={(e) => { if (e.key === "Enter" && isUrl(value)) { e.preventDefault(); setEditing(false); } rest.onKeyDown?.(e); }} className={className} />;
  }
  // เปิดจาก setTimeout (รอแยกดับเบิลคลิก) · ไม่ใช้ "noopener" ในพารามิเตอร์ (ทำให้ได้ null) แต่ตัด opener เองหลังเปิด · ถูกบล็อก → ใช้ปุ่ม ↗
  const open = () => { const w = window.open(value.trim(), "_blank"); if (w) w.opener = null; };
  return (
    <div className={`flex items-center gap-1 ${className}`} title={disabled ? value : "กดเพื่อเปิดลิงก์ · ดับเบิลคลิกเพื่อแก้ไข"}>
      {/* กดครั้งเดียว = เปิด (รอดูว่าเป็นดับเบิลคลิกไหม 250ms) · ดับเบิลคลิก = แก้ไข */}
      <a href={value.trim()} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-brand-700 underline"
        onClick={(e) => { e.preventDefault(); if (disabled) { open(); return; } if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => { timer.current = null; open(); }, 250); }}
        onDoubleClick={(e) => { e.preventDefault(); if (timer.current) { clearTimeout(timer.current); timer.current = null; } if (!disabled) setEditing(true); }}>{value.trim()}</a>
      {/* ↗ เปิดทันทีแบบลิงก์ปกติ (ไม่หน่วง) — เผื่อเบราว์เซอร์บางตัว (เช่น Safari) บล็อกการเปิดแท็บที่หน่วงเวลา */}
      <a href={value.trim()} target="_blank" rel="noopener noreferrer" aria-label="เปิดลิงก์ในแท็บใหม่" className="shrink-0 px-1 text-xs text-slate-500 hover:text-slate-800">↗</a>
      {!disabled && <button type="button" onClick={() => setEditing(true)} aria-label="แก้ไขลิงก์" className="shrink-0 px-1 text-xs text-slate-500 hover:text-slate-800">✎</button>}
    </div>
  );
}
