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
          สำหรับดาวน์โหลดไฟล์สำรองฐานข้อมูล (`.sql`) หรือรายการใบสั่งจอง (`.csv`)
        </p>
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          ยังไม่มีเส้น API สำหรับดาวน์โหลดไฟล์สำรองในระบบ (มีเฉพาะเส้น <code className="font-mono text-slate-800">/api/admin/restore</code>)
        </div>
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
