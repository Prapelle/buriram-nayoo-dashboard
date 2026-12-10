/**
 * สิทธิ์ข้อมูลรายคน (ระบบทีม 10/12/2026): 1:1 · เช็กลิสต์ JD · คะแนนพิชชิ่ง · โน้ตปฏิทิน
 * ข้อยกเว้นของกติกา "ทุก Role เปิดได้ทุกหน้า" — ต้องเรียกใน route handler และ service เสมอ ไม่ใช่แค่ซ่อนเมนู
 * - เห็นได้เฉพาะ Super Admin และเจ้าตัว
 * - Role Admin และคนที่มีตำแหน่ง admin_office ไม่ได้สิทธิ์เพิ่มจากตำแหน่ง (ตำแหน่งไม่ถูกนำมาคิดในไฟล์นี้)
 * ไฟล์นี้ไม่ import ฝั่ง Server เพื่อให้เทสต์และใช้ได้ทุกที่
 */
import { normRole, type Role } from "./roles";

export type Viewer = { email?: string | null; role?: Role | string | null } | null | undefined;

export class PeopleAccessError extends Error {
  constructor(public status: 401 | 403, message: string, public code: "UNAUTHENTICATED" | "FORBIDDEN") { super(message); }
}

export const normEmail = (v: unknown) => String(v ?? "").trim().toLowerCase();

/** ผู้ดูที่ล็อกอินและมี Role ถูกต้อง */
const valid = (v: Viewer) => !!normEmail(v?.email) && !!normRole(v?.role);

export const isSuperAdmin = (v: Viewer) => valid(v) && normRole(v?.role) === "super_admin";

/** เป็นเจ้าตัว (เทียบอีเมลแบบไม่สนตัวพิมพ์เล็กใหญ่) */
export const isSelf = (v: Viewer, targetEmail: unknown) => valid(v) && !!normEmail(targetEmail) && normEmail(v?.email) === normEmail(targetEmail);

/** ดูข้อมูลรายคนของ targetEmail ได้ไหม: Super Admin หรือเจ้าตัว */
export const canViewPerson = (v: Viewer, targetEmail: unknown) => !!normEmail(targetEmail) && (isSuperAdmin(v) || isSelf(v, targetEmail));

/** ขอบเขตการค้นรายการ: null = ทุกคน (Super Admin) · อีเมล = เฉพาะของตัวเอง */
export function personScope(v: Viewer): string | null {
  if (!valid(v)) throw new PeopleAccessError(401, "ยังไม่ได้เข้าสู่ระบบ", "UNAUTHENTICATED");
  return isSuperAdmin(v) ? null : normEmail(v?.email);
}

/** ใช้ใน service/API: ไม่ใช่ Super Admin → 403 */
export function requireSuperAdmin(v: Viewer): void {
  if (!valid(v)) throw new PeopleAccessError(401, "ยังไม่ได้เข้าสู่ระบบ", "UNAUTHENTICATED");
  if (!isSuperAdmin(v)) throw new PeopleAccessError(403, "เฉพาะผู้บริหาร (Super Admin)", "FORBIDDEN");
}

/** ใช้ใน service/API: ไม่ใช่ Super Admin และไม่ใช่เจ้าตัว → 403 */
export function requireViewPerson(v: Viewer, targetEmail: unknown): void {
  if (!valid(v)) throw new PeopleAccessError(401, "ยังไม่ได้เข้าสู่ระบบ", "UNAUTHENTICATED");
  if (!canViewPerson(v, targetEmail)) throw new PeopleAccessError(403, "ไม่มีสิทธิ์ดูข้อมูลของคนนี้", "FORBIDDEN");
}

/** ใช้ใน service/API: เขียนได้เฉพาะเจ้าตัว (เช่น โน้ตปฏิทิน — Super Admin อ่านอย่างเดียว) */
export function requireSelf(v: Viewer, ownerEmail: unknown): void {
  if (!valid(v)) throw new PeopleAccessError(401, "ยังไม่ได้เข้าสู่ระบบ", "UNAUTHENTICATED");
  if (!isSelf(v, ownerEmail)) throw new PeopleAccessError(403, "แก้ได้เฉพาะเจ้าของ", "FORBIDDEN");
}
