import { isTestMode } from "@/lib/db";

/** แถบเตือนบนสุดทุกหน้า เวลาระบบอยู่ในโหมดทดสอบ (ใช้ฐานข้อมูลคนละตัว) */
export async function TestModeBanner() {
  if (!(await isTestMode())) return null;
  return (
    <div className="no-print sticky top-0 z-[60] flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 bg-amber-400 px-3 py-1.5 text-center text-sm font-bold text-amber-950">
      <span>⚠ โหมดทดสอบ — ข้อมูลที่กรอกตอนนี้อยู่ในฐานข้อมูลทดสอบ ไม่ใช่ข้อมูลจริง</span>
      <span className="font-normal">ใบเสร็จและรายการทั้งหมดเป็นของทดลอง</span>
    </div>
  );
}
