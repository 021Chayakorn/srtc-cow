/** ป้องกัน CSRF สำหรับ route ที่รับ POST: Origin (ถ้ามี) ต้องตรงกับ Host */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!origin || !host) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
