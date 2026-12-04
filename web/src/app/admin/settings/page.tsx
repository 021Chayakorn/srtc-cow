import { one, thaiDateTime } from "@/lib/db";
import {
  saveYearAction, savePromptPayAction, saveSlipSettingAction,
  saveNotifySettingAction, saveLoginSettingAction, saveSettingAction,
} from "../actions";

type PromptPay = { type?: string; target?: string; name?: string };
type Slip = { max_size_mb?: number; accept?: string[] };
type Notify = { before_expire_minutes?: number; channel?: string };
type Login = { max_fail?: number; lock_minutes?: number };

const FILE_TYPES = [
  { v: "image/jpeg", l: "รูป JPG" },
  { v: "image/png", l: "รูป PNG" },
  { v: "image/webp", l: "รูป WEBP" },
  { v: "application/pdf", l: "ไฟล์ PDF" },
];

async function setting<T>(key: string) {
  const r = await one<{ value: T; updated_at: string }>(`SELECT value, updated_at FROM app_setting WHERE key=$1`, [key]);
  return { value: (r?.value ?? {}) as T, updated_at: r?.updated_at };
}

function Card({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="text-xl font-bold text-blue-900">{title}</h2>
      {desc && <p className="mb-4 text-base text-slate-600">{desc}</p>}
      {children}
    </section>
  );
}

export default async function AdminSettings() {
  const year = await one<{
    id: number; year_be: number; label: string; hold_minutes: number;
    pickup_date: string | Date | null; order_open_at: string | Date | null; order_close_at: string | Date | null;
  }>(`SELECT id, year_be, label, hold_minutes, pickup_date, order_open_at, order_close_at FROM academic_year WHERE is_active`);

  const pp = await setting<PromptPay>("promptpay");
  const slip = await setting<Slip>("slip");
  const notify = await setting<Notify>("notify");
  const login = await setting<Login>("login");

  const iso = (d: string | Date | null | undefined) => (d ? new Date(d).toISOString().slice(0, 16) : "");
  const ymd = (d: string | Date | null | undefined) => (d ? new Date(d).toISOString().slice(0, 10) : "");
  const accept = slip.value.accept ?? ["image/jpeg", "image/png", "application/pdf"];

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-blue-900">ตั้งค่าระบบ</h1>

      {year && (
        <Card title={`ปีการศึกษา ${year.year_be}`} desc="ช่วงเวลาเปิดสั่งจอง อายุใบสั่งจอง และวันนัดรับของ">
          <form action={saveYearAction} className="grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="id" value={year.id} />
            <div>
              <label className="label">ชื่อที่แสดงให้นักเรียนเห็น</label>
              <input name="label" defaultValue={year.label} className="input" />
            </div>
            <div>
              <label className="label">ให้เวลาชำระเงินกี่นาที</label>
              <input name="hold_minutes" type="number" min={30} step={30} defaultValue={year.hold_minutes} className="input" />
              <p className="pt-1 text-sm text-slate-500">
                ตอนนี้ = {Math.round(year.hold_minutes / 60)} ชั่วโมง · เลยกำหนดระบบจะยกเลิกใบสั่งจองอัตโนมัติ
              </p>
            </div>
            <div>
              <label className="label">เปิดให้สั่งจองตั้งแต่</label>
              <input name="order_open_at" type="datetime-local" defaultValue={iso(year.order_open_at)} className="input" />
            </div>
            <div>
              <label className="label">ปิดรับสั่งจองวันที่</label>
              <input name="order_close_at" type="datetime-local" defaultValue={iso(year.order_close_at)} className="input" />
            </div>
            <div>
              <label className="label">วันนัดรับของ</label>
              <input name="pickup_date" type="date" defaultValue={ymd(year.pickup_date)} className="input" />
            </div>
            <div className="sm:col-span-2"><button className="btn-primary">บันทึกปีการศึกษา</button></div>
          </form>
        </Card>
      )}

      <Card title="บัญชีพร้อมเพย์ (ใช้สร้าง QR)" desc="ยอดเงินจะถูกล็อกให้ตรงกับใบสั่งจองโดยอัตโนมัติ">
        <form action={savePromptPayAction} className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label">ประเภท</label>
            <select name="type" defaultValue={pp.value.type ?? "PHONE"} className="input">
              <option value="PHONE">เบอร์โทรศัพท์ (10 หลัก)</option>
              <option value="CITIZEN">เลขประจำตัวประชาชน (13 หลัก)</option>
              <option value="EWALLET">เลข e-Wallet / นิติบุคคล</option>
            </select>
          </div>
          <div>
            <label className="label">เลขพร้อมเพย์</label>
            <input name="target" inputMode="numeric" defaultValue={pp.value.target ?? ""} className="input" placeholder="เช่น 0812345678" required />
          </div>
          <div>
            <label className="label">ชื่อบัญชีที่แสดง</label>
            <input name="name" defaultValue={pp.value.name ?? ""} className="input" placeholder="กิจกรรมส่งเสริมสหการ วท.สุราษฎร์ธานี" />
          </div>
          <div className="sm:col-span-3 flex items-center gap-4">
            <button className="btn-primary">บันทึกพร้อมเพย์</button>
            {pp.value.target === "0000000000" && (
              <span className="text-base font-semibold text-red-700">⚠ ยังเป็นเลขตัวอย่าง QR ยังโอนเงินจริงไม่ได้</span>
            )}
          </div>
        </form>
      </Card>

      <Card title="ไฟล์สลิปโอนเงิน" desc="จำกัดขนาดและชนิดไฟล์ที่ผู้ปกครองอัปโหลดได้">
        <form action={saveSlipSettingAction} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">ขนาดไฟล์สูงสุด (MB)</label>
            <input name="max_size_mb" type="number" min={1} max={20} defaultValue={slip.value.max_size_mb ?? 5} className="input" />
          </div>
          <div>
            <span className="label">ชนิดไฟล์ที่รับ</span>
            <div className="flex flex-wrap gap-4 pt-2 text-lg">
              {FILE_TYPES.map((t) => (
                <label key={t.v} className="flex items-center gap-2">
                  <input type="checkbox" name="accept" value={t.v} defaultChecked={accept.includes(t.v)} className="h-5 w-5" />
                  {t.l}
                </label>
              ))}
            </div>
          </div>
          <div className="sm:col-span-2"><button className="btn-primary">บันทึกการตั้งค่าสลิป</button></div>
        </form>
      </Card>

      <Card title="การแจ้งเตือน" desc="เตือนผู้ปกครองก่อนใบสั่งจองหมดเวลา">
        <form action={saveNotifySettingAction} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">เตือนก่อนหมดเวลากี่ชั่วโมง</label>
            <input
              name="before_expire_hours" type="number" min={1} max={72}
              defaultValue={Math.round((notify.value.before_expire_minutes ?? 360) / 60)} className="input"
            />
          </div>
          <div>
            <label className="label">ช่องทางแจ้งเตือน</label>
            <select name="channel" defaultValue={notify.value.channel ?? "SMS"} className="input">
              <option value="SMS">SMS</option>
              <option value="LINE">LINE</option>
              <option value="EMAIL">อีเมล</option>
              <option value="INAPP">แจ้งในระบบเท่านั้น</option>
            </select>
          </div>
          <div className="sm:col-span-2"><button className="btn-primary">บันทึกการแจ้งเตือน</button></div>
        </form>
      </Card>

      <Card title="ความปลอดภัยการเข้าสู่ระบบ" desc="ป้องกันการสุ่มเดารหัสผู้สมัคร">
        <form action={saveLoginSettingAction} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">กรอกผิดได้กี่ครั้ง</label>
            <input name="max_fail" type="number" min={3} max={20} defaultValue={login.value.max_fail ?? 5} className="input" />
          </div>
          <div>
            <label className="label">ล็อกนานกี่นาที</label>
            <input name="lock_minutes" type="number" min={1} max={240} defaultValue={login.value.lock_minutes ?? 15} className="input" />
          </div>
          <div className="sm:col-span-2"><button className="btn-primary">บันทึกความปลอดภัย</button></div>
        </form>
      </Card>

      <details className="rounded-2xl border border-slate-200 bg-white p-6">
        <summary className="cursor-pointer text-lg font-bold text-slate-700">
          โหมดขั้นสูง: แก้ค่าเป็น JSON (สำหรับผู้ดูแลระบบเท่านั้น)
        </summary>
        <div className="mt-4 space-y-4">
          {[
            { key: "promptpay", v: pp },
            { key: "slip", v: slip },
            { key: "notify", v: notify },
            { key: "login", v: login },
          ].map(({ key, v }) => (
            <form key={key} action={saveSettingAction} className="space-y-2">
              <input type="hidden" name="key" value={key} />
              <label className="label">
                {key} <span className="font-normal text-slate-500">· แก้ล่าสุด {thaiDateTime(v.updated_at)}</span>
              </label>
              <textarea name="value" rows={3} defaultValue={JSON.stringify(v.value, null, 2)} className="input font-mono text-base" />
              <button className="btn-ghost btn-sm">บันทึก {key}</button>
            </form>
          ))}
        </div>
      </details>
    </div>
  );
}
