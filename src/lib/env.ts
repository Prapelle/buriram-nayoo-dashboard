function req(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable: ${name}`);
  return v;
}

/** ทนต่อการวางคีย์ผิดรูป: มีเครื่องหมายคำพูด, \\n เป็นตัวอักษร, ขึ้นบรรทัดใหม่ถูกแทนด้วยเว้นวรรค */
function normalizePem(raw: string): string {
  const cleaned = raw.trim().replace(/^["']|["'],?$/g, "").replace(/\\n/g, "\n");
  const body = cleaned
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "")
    .replace(/-----END [A-Z ]*PRIVATE KEY-----/, "")
    .replace(/\s+/g, "");
  const lines = body.match(/.{1,64}/g) ?? [];
  return `-----BEGIN PRIVATE KEY-----\n${lines.join("\n")}\n-----END PRIVATE KEY-----\n`;
}

export const env = {
  get sheetId() { return req("GOOGLE_SHEET_ID"); },
  get saEmail() { return req("GOOGLE_SERVICE_ACCOUNT_EMAIL"); },
  // รองรับทั้งกรณีใส่ \n เป็นตัวอักษร และขึ้นบรรทัดจริง
  get saKey() { return normalizePem(req("GOOGLE_PRIVATE_KEY")); },
  get initialAdmin() { return (process.env.INITIAL_ADMIN_EMAIL ?? "").trim().toLowerCase(); },
  /** Google Calendar ของบัญชีกลางบริษัท (ระบบทีม เฟส 5B, 10/12/2026) — ไม่ครบ 3 ค่า = null (ปิดฟีเจอร์เงียบ ๆ) · scope calendar.events อย่างเดียว */
  get gcal(): { clientId: string; clientSecret: string; refreshToken: string } | null {
    const clientId = (process.env.GCAL_CLIENT_ID ?? "").trim(), clientSecret = (process.env.GCAL_CLIENT_SECRET ?? "").trim(), refreshToken = (process.env.GCAL_REFRESH_TOKEN ?? "").trim();
    return clientId && clientSecret && refreshToken ? { clientId, clientSecret, refreshToken } : null;
  },
};
