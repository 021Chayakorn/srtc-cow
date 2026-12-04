import { query } from "@/lib/db";
import { saveStaffAction, deleteStaffAction } from "../actions";

const ROLES: { v: string; l: string }[] = [
  { v: "ADMIN", l: "แอดมิน (ทำได้ทุกอย่าง)" },
  { v: "TEACHER", l: "ครู (ยืนยันสลิป, ดูรายการ)" },
  { v: "FINANCE", l: "การเงิน (สลิป + เงินสด)" },
  { v: "ISSUER", l: "จ่ายของ" },
];

export default async function AdminUsers() {
  const rows = await query<{ id: number; username: string; full_name: string; is_active: boolean; roles: string[]; last_login_at: string | null }>(
    `SELECT s.id, s.username, s.full_name, s.is_active, s.last_login_at,
            COALESCE(array_agg(r.role::text) FILTER (WHERE r.role IS NOT NULL), '{}') AS roles
       FROM staff_user s LEFT JOIN staff_user_role r ON r.staff_id = s.id
      GROUP BY s.id ORDER BY s.is_active DESC, s.username`,
  );

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-blue-900">ผู้ใช้เจ้าหน้าที่</h1>

      <details className="card" open={rows.length === 0}>
        <summary className="cursor-pointer text-lg font-bold text-blue-900">+ เพิ่มผู้ใช้ใหม่</summary>
        <form action={saveStaffAction} className="mt-4 grid gap-3 sm:grid-cols-2">
          <div><label className="label">ชื่อผู้ใช้</label><input name="username" className="input" required /></div>
          <div><label className="label">ชื่อ-นามสกุล</label><input name="full_name" className="input" required /></div>
          <div><label className="label">รหัสผ่าน</label><input name="password" type="password" className="input" required /></div>
          <div>
            <span className="label">สิทธิ์</span>
            <div className="space-y-1">
              {ROLES.map((r) => (
                <label key={r.v} className="flex items-center gap-2 text-base">
                  <input type="checkbox" name="roles" value={r.v} className="h-5 w-5" /> {r.l}
                </label>
              ))}
            </div>
          </div>
          <input type="hidden" name="is_active" value="true" />
          <div className="sm:col-span-2"><button className="btn-primary">บันทึก</button></div>
        </form>
      </details>

      <div className="space-y-3">
        {rows.map((u) => (
          <form key={u.id} action={saveStaffAction} className={`card grid gap-3 sm:grid-cols-5 ${u.is_active ? "" : "opacity-60"}`}>
            <input type="hidden" name="id" value={u.id} />
            <div><label className="label text-base">ชื่อผู้ใช้</label><input name="username" defaultValue={u.username} className="input btn-sm" /></div>
            <div><label className="label text-base">ชื่อ-นามสกุล</label><input name="full_name" defaultValue={u.full_name} className="input btn-sm" /></div>
            <div><label className="label text-base">รหัสผ่านใหม่</label><input name="password" type="password" placeholder="เว้นว่าง = ไม่เปลี่ยน" className="input btn-sm" /></div>
            <div className="sm:col-span-2">
              <span className="label text-base">สิทธิ์</span>
              <div className="flex flex-wrap gap-3 text-base">
                {ROLES.map((r) => (
                  <label key={r.v} className="flex items-center gap-1">
                    <input type="checkbox" name="roles" value={r.v} defaultChecked={u.roles.includes(r.v)} className="h-4 w-4" /> {r.v}
                  </label>
                ))}
                <label className="flex items-center gap-1">
                  <input type="checkbox" name="is_active" defaultChecked={u.is_active} className="h-4 w-4" /> เปิดใช้
                </label>
              </div>
            </div>
            <div className="sm:col-span-5 flex items-center gap-3">
              <button className="btn-primary btn-sm">บันทึก</button>
              <span className="text-sm text-slate-500">
                เข้าระบบล่าสุด: {u.last_login_at ? new Date(u.last_login_at).toLocaleString("th-TH") : "-"}
              </span>
              <span className="ml-auto">
                <button formAction={deleteStaffAction} className="btn-danger btn-sm" name="id" value={u.id}>
                  ปิดใช้งาน
                </button>
              </span>
            </div>
          </form>
        ))}
      </div>
    </div>
  );
}
