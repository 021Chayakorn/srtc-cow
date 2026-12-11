import { query } from "@/lib/db";
import { IconPlus } from "@/components/icons";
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
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">ผู้ใช้เจ้าหน้าที่</h1>

      <details className="card" open={rows.length === 0}>
        <summary className="flex cursor-pointer items-center gap-2 text-base font-bold text-blue-800">
          <IconPlus size={18} />
          <span>เพิ่มผู้ใช้ใหม่</span>
        </summary>
        <form action={saveStaffAction} className="mt-4 grid gap-3 sm:grid-cols-2">
          <div><label className="label">ชื่อผู้ใช้</label><input name="username" className="input" required /></div>
          <div><label className="label">ชื่อ-นามสกุล</label><input name="full_name" className="input" required /></div>
          <div><label className="label">รหัสผ่าน</label><input name="password" type="password" className="input" required /></div>
          <div>
            <span className="label">สิทธิ์</span>
            <div className="space-y-1">
              {ROLES.map((r) => (
                <label key={r.v} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="roles" value={r.v} className="h-4 w-4 accent-blue-700" /> {r.l}
                </label>
              ))}
            </div>
          </div>
          <input type="hidden" name="is_active" value="true" />
          <div className="sm:col-span-2"><button className="btn-primary">บันทึก</button></div>
        </form>
      </details>

      <ul className="table-shell max-h-[70vh] divide-y divide-slate-100 overflow-y-auto">
        {rows.map((u) => (
          <li key={u.id} className={u.is_active ? "" : "opacity-60"}>
          <details className="group">
          <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
            <span className="font-semibold text-slate-900">{u.full_name}</span>
            <span className="font-mono text-xs text-slate-500">@{u.username}</span>
            <span className="flex flex-wrap gap-1">
              {u.roles.map((r) => <span key={r} className="badge border-blue-200 bg-blue-50 text-xs text-blue-800">{r}</span>)}
              {!u.is_active && <span className="badge border-slate-300 bg-slate-100 text-xs text-slate-600">ปิดใช้</span>}
            </span>
            <span className="ml-auto text-sm text-blue-700 group-open:hidden">แก้ไข ▾</span>
            <span className="ml-auto hidden text-sm text-slate-500 group-open:inline">ปิด ▴</span>
          </summary>
          <form action={saveStaffAction} className="grid gap-3 border-t border-slate-100 bg-slate-50/60 p-3 sm:grid-cols-5">
            <input type="hidden" name="id" value={u.id} />
            <div><label className="label text-xs">ชื่อผู้ใช้</label><input name="username" defaultValue={u.username} className="input btn-sm" /></div>
            <div><label className="label text-xs">ชื่อ-นามสกุล</label><input name="full_name" defaultValue={u.full_name} className="input btn-sm" /></div>
            <div><label className="label text-xs">รหัสผ่านใหม่</label><input name="password" type="password" placeholder="เว้นว่าง = ไม่เปลี่ยน" className="input btn-sm" /></div>
            <div className="sm:col-span-2">
              <span className="label text-xs">สิทธิ์</span>
              <div className="flex flex-wrap gap-3 pt-1 text-sm font-medium text-slate-700">
                {ROLES.map((r) => (
                  <label key={r.v} className="flex items-center gap-1.5">
                    <input type="checkbox" name="roles" value={r.v} defaultChecked={u.roles.includes(r.v)} className="h-4 w-4 accent-blue-700" /> {r.v}
                  </label>
                ))}
                <label className="flex items-center gap-1.5 text-emerald-700">
                  <input type="checkbox" name="is_active" defaultChecked={u.is_active} className="h-4 w-4 accent-emerald-700" /> เปิดใช้
                </label>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 sm:col-span-5">
              <button className="btn-primary btn-sm">บันทึก</button>
              <span className="tnum text-xs text-slate-500">
                เข้าระบบล่าสุด: {u.last_login_at ? new Date(u.last_login_at).toLocaleString("th-TH") : "-"}
              </span>
              <span className="ml-auto">
                <button formAction={deleteStaffAction} className="btn-danger btn-sm">
                  ปิดใช้งาน
                </button>
              </span>
            </div>
          </form>
          </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
