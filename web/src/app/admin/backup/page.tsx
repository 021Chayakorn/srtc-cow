import { IconDatabase } from "@/components/icons";
import RestoreForm from "./restore-form";

export default function AdminBackupPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">สำรอง / กู้คืนฐานข้อมูล</h1>

      <section className="card space-y-3">
        <div className="flex items-center gap-2.5">
          <IconDatabase size={20} className="text-blue-700" />
          <h2 className="text-lg font-bold text-slate-900">สำรองฐานข้อมูล (Backup)</h2>
        </div>
        <p className="text-sm text-slate-600">
          ดาวน์โหลดไฟล์สำรองทั้งฐานข้อมูล (ใช้กู้คืนด้านล่างได้) หรือรายการใบสั่งจองเป็นไฟล์ Excel/CSV
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <a href="/api/admin/backup" download className="btn-primary">
            ดาวน์โหลดไฟล์สำรอง (.sql)
          </a>
          <a href="/api/admin/backup?format=csv" download className="btn-ghost">
            ดาวน์โหลดรายการใบสั่งจอง (.csv)
          </a>
        </div>
        <p className="text-xs text-slate-500">
          ไฟล์ .sql ไม่รวมรูปสลิปและใบเสร็จ PDF (เก็บอยู่ในโฟลเดอร์ uploads ของ server) · ควรสำรองก่อนรีเซ็ตหรือกู้คืนทุกครั้ง
        </p>
      </section>

      <section className="card space-y-4">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-lg font-bold text-slate-900">กู้คืนฐานข้อมูล (Restore)</h2>
          <p className="mt-0.5 text-sm text-slate-600">
            อัปโหลดไฟล์สำรอง <code className="font-mono">.sql</code> เพื่อนำเข้าข้อมูลกลับสู่ระบบ
          </p>
        </div>

        <RestoreForm />
      </section>
    </div>
  );
}
