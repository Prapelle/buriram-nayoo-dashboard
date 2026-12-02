// บังคับวันติดต่อครั้งถัดไปเมื่อย้ายสถานะ (2/12/2026) — รัน: npx tsx tests/next-contact.test.mts
import assert from "node:assert/strict";
const N = await import("../src/lib/next-contact");
const t = (name: string, fn: () => void) => { fn(); console.log("  ✓", name); };
t("เสนอวัน = อีก 3 วันทำการ (ข้ามวันอาทิตย์)", () => {
  assert.equal(N.suggestNext("2026-12-03"), "2026-12-07"); // พฤ. → ศ. ส. (ข้าม อา.) จ.
  assert.equal(N.suggestNext("2026-12-07", new Set(["2026-12-08"])), "2026-12-11"); // ข้ามวันหยุดบริษัท
});
t("ส่งมาว่าง = ใช้วันที่เสนอ · ผ่านไปแล้ว / ผิดรูปแบบ = error · วันนี้ใช้ได้", () => {
  assert.deepEqual(N.resolveNext("", "2026-12-03"), { ok: true, value: "2026-12-07" });
  assert.deepEqual(N.resolveNext("2026-12-03", "2026-12-03"), { ok: true, value: "2026-12-03" });
  assert.equal(N.resolveNext("2026-12-02", "2026-12-03").ok, false);
  assert.equal(N.resolveNext("12/12/2026", "2026-12-03").ok, false);
});
t("สถานะปิดงานไม่ต้องใส่ · ที่เหลือต้องใส่", () => {
  assert.equal(N.leadNeedsNext({ need: "ขาย", sell_status: "สนใจขาย" }), true);
  assert.equal(N.leadNeedsNext({ need: "ขาย", sell_status: "ขายแล้ว" }), false);
  assert.equal(N.leadNeedsNext({ need: "ซื้อ", call_status: "รอเข้าชม" }), true);
  for (const c of ["ซื้อสำเร็จ", "กู้ไม่ผ่าน", "ไม่สนใจ"]) assert.equal(N.leadNeedsNext({ need: "ซื้อ", call_status: c }), false, c);
  assert.equal(N.leadNeedsNext({ need: "เช่า", call_status: "ติดต่อได้แล้ว", buy_status: "Archive" }), false);
  assert.equal(N.devNeedsNext("มีแผนเข้าพบ"), true);
  for (const s of ["ปิดการขาย", "ไม่ให้เข้าพบ", "กำลังใช้ Product", "ใกล้หมดสัญญา"]) assert.equal(N.devNeedsNext(s), false, s);
});
console.log("next-contact: ผ่านทั้งหมด");
