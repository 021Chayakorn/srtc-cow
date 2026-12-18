import { one, thaiDateTime } from "@/lib/db";
import { IconAlert } from "@/components/icons";
import {
  saveYearAction, savePromptPayAction, saveSlipSettingAction,
  saveNotifySettingAction, saveLoginSettingAction, saveOrderingSettingAction, saveSettingAction,
  setModeAction, rebuildTestDbAction, clearTestDataAction, saveNameSearchAction, saveTransferAction,
} from "../actions";
import { isTestMode } from "@/lib/db";
import { testDbStatus, TEST_DB_NAME, LIVE_DB_NAME } from "@/lib/test-db";

type PromptPay = { type?: string; target?: string; name?: string };
type Slip = { max_size_mb?: number; accept?: string[] };
type Notify = { before_expire_minutes?: number; channel?: string };
type Login = { max_fail?: number; lock_minutes?: number };
type Ordering = { enabled?: boolean };

const FILE_TYPES = [
  { v: "image/jpeg", l: "รูป JPG" },
  { v: "image/png", l: "รูป PNG" },
  { v: "image/webp", l: "รูป WEBP" },
];

async function setting<T>(key: string) {
  const r = await one<{ value: T; updated_at: string }>(`SELECT value, updated_at FROM app_setting WHERE key=$1`, [key]);
  return { value: (r?.value ?? {}) as T, updated_at: r?.updated_at };
}

function Card({ title, desc, open = false, children }: { title: string; desc?: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details className="card group" open={open}>
      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <div>
          <h2 className="text-base font-bold text-slate-900">{title}</h2>
          {desc && <p className="mt-0.5 text-sm text-slate-500">{desc}</p>}
        </div>
        <span className="mt-1 text-slate-400 transition group-open:rotate-180" aria-hidden>▾</span>
      </summary>
      <div className="mt-3 border-t border-slate-100 pt-3">{children}</div>
    </details>
  );
}

export default async function AdminSettings() {
  const year = await one<{
    id: number; year_be: number; label: string; hold_minutes: number;
    pickup_date: string | Date | null; order_open_at: string | Date | null; order_close_at: string | Date | null;
  }>(`SELECT id, year_be, label, hold_minutes, pickup_date, order_open_at, order_close_at FROM academic_year WHERE is_active`);

  const test = await isTestMode();
  const testDb = await testDbStatus();
  const nameSearch = await setting<{ enabled?: boolean }>("name_search");
  const transfer = await setting<{ enabled?: boolean }>("transfer");
  const transferOn = transfer.value.enabled !== false;
  const pp = await setting<PromptPay>("promptpay");
  const slip = await setting<Slip>("slip");
  const notify = await setting<Notify>("notify");
  const login = await setting<Login>("login");
  const ordering = await setting<Ordering>("ordering");

  const iso = (d: string | Date | null | undefined) => (d ? new Date(d).toISOString().slice(0, 16) : "");
  const ymd = (d: string | Date | null | undefined) => (d ? new Date(d).toISOString().slice(0, 10) : "");
  const accept = (slip.value.accept ?? ["image/jpeg", "image/png"]).filter((t) => t.startsWith("image/"));

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">ตั้งค่าระบบ</h1>

      <section className={`rounded-2xl border-2 p-5 ${test ? "border-amber-400 bg-amber-50" : "border-slate-200 bg-white"}`}>
        <h2 className="text-lg font-bold text-blue-900">โหมดการใช้งาน</h2>
        <p className="mb-3 text-sm text-slate-600">
          โหมดทดสอบจะสลับไปใช้ <b>ฐานข้อมูลคนละตัว</b> (<span className="tnum">{TEST_DB_NAME}</span>)
          กดใช้งานได้เหมือนจริงทุกอย่าง แต่ไม่แตะข้อมูลจริงใน <span className="tnum">{LIVE_DB_NAME}</span> เลย
        </p>

        <div className="mb-3 flex flex-wrap items-center gap-3">
          <span className={`badge px-3 py-1.5 text-base ${test ? "bg-amber-200 text-amber-900" : "bg-green-100 text-green-800"}`}>
            ตอนนี้: {test ? "โหมดทดสอบ" : "ใช้งานจริง"}
          </span>
          <form action={setModeAction}>
            <input type="hidden" name="mode" value={test ? "live" : "test"} />
            <button className={test ? "btn-ok btn-sm" : "btn-ghost btn-sm"}>
              {test ? "กลับไปใช้งานจริง" : "สลับไปโหมดทดสอบ"}
            </button>
          </form>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <div className="text-base font-semibold text-slate-800">ฐานข้อมูลทดสอบ</div>
          {testDb.exists ? (
            <p className="text-sm text-slate-600">
              พร้อมใช้งาน · รายชื่อ {(testDb.applicants ?? 0).toLocaleString("th-TH")} คน ·
              ใบสั่งจองที่ทดลองไว้ {(testDb.orders ?? 0).toLocaleString("th-TH")} ใบ
            </p>
          ) : (
            <p className="text-sm font-semibold text-amber-800">
              ยังไม่ได้สร้าง — ต้องสร้างก่อนจึงจะสลับไปโหมดทดสอบได้
            </p>
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            <form action={rebuildTestDbAction}>
              <button className="btn-primary btn-sm">
                {testDb.exists ? "รีเซ็ตฐานข้อมูลทดสอบจากข้อมูลจริง" : "สร้างฐานข้อมูลทดสอบ"}
              </button>
            </form>
            {testDb.exists && (
              <form action={clearTestDataAction}>
                <button className="btn-ghost btn-sm">ล้างเฉพาะรายการที่ทดลองไว้</button>
              </form>
            )}
          </div>
          <p className="pt-2 text-xs text-slate-500">
            คัดลอกรายชื่อนักเรียน สินค้า และใบสั่งจองรายแผนกจากของจริงมาให้ครบ แล้วล้างใบสั่งจอง/การชำระเงินออก
            เพื่อเริ่มทดสอบจากศูนย์ (อ่านข้อมูลจริงอย่างเดียว ไม่แก้ไข)
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-bold text-blue-900">ช่องค้นหาชื่อในหน้าแรก</h2>
        <p className="mb-3 text-sm text-slate-600">
          เปิดไว้ = ผู้ปกครองพิมพ์ชื่อหรือนามสกุลเพื่อหารหัสผู้สมัครของตัวเองได้ ·
          ปิดไว้ = ต้องกรอกรหัส 11 หลักเองเท่านั้น
        </p>
        <form action={saveNameSearchAction} className="flex flex-wrap items-center gap-3">
          <span className={`badge px-3 py-1.5 text-base ${nameSearch.value.enabled ? "bg-green-100 text-green-800" : "bg-slate-200 text-slate-700"}`}>
            ตอนนี้: {nameSearch.value.enabled ? "เปิดใช้งาน" : "ปิดอยู่"}
          </span>
          <input type="hidden" name="enabled" value={nameSearch.value.enabled ? "" : "on"} />
          <button className={nameSearch.value.enabled ? "btn-ghost btn-sm" : "btn-ok btn-sm"}>
            {nameSearch.value.enabled ? "ปิดช่องค้นหาชื่อ" : "เปิดช่องค้นหาชื่อ"}
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-bold text-blue-900">การชำระเงินด้วยการโอน</h2>
        <p className="mb-3 text-sm text-slate-600">
          ปิดแล้วนักเรียนจะเลือกได้เฉพาะ “จ่ายเงินสดที่งานสหการ” · ใบที่ส่งสลิปไว้แล้วยังตรวจได้ตามปกติ
        </p>
        <form action={saveTransferAction} className="flex flex-wrap items-center gap-3">
          <span className={`badge px-3 py-1.5 text-base ${transferOn ? "bg-green-100 text-green-800" : "bg-amber-200 text-amber-900"}`}>
            ตอนนี้: {transferOn ? "เปิดรับโอนเงิน" : "ปิดรับโอนเงิน (เงินสดเท่านั้น)"}
          </span>
          <input type="hidden" name="enabled" value={transferOn ? "" : "on"} />
          <button className={transferOn ? "btn-ghost btn-sm" : "btn-ok btn-sm"}>
            {transferOn ? "ปิดการโอนเงิน" : "เปิดการโอนเงิน"}
          </button>
        </form>
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-2">
      <Card
        title="การสั่งจอง"
        desc="ปิดรับรายการใหม่ชั่วคราว โดยใบสั่งจองเดิมยังชำระเงินและส่งสลิปได้"
        open
      >
        <form action={saveOrderingSettingAction} className="space-y-3">
          <label className="flex items-center gap-3 text-sm font-semibold text-slate-800">
            <input
              type="checkbox"
              name="enabled"
              value="on"
              defaultChecked={ordering.value.enabled !== false}
              className="h-5 w-5 accent-blue-700"
            />
            เปิดรับสั่งจอง
          </label>
          <p className="text-sm text-slate-500">
            เมื่อนำเครื่องหมายออกและบันทึก นักเรียนจะสร้างหรือแก้ไขใบสั่งจองไม่ได้
          </p>
          <button className="btn-primary">บันทึกสถานะการสั่งจอง</button>
        </form>
      </Card>

      {year && (
        <Card title={`ปีการศึกษา ${year.year_be}`} desc="ช่วงเวลาเปิดสั่งจอง อายุใบสั่งจอง และวันนัดรับของ" open>
          <form action={saveYearAction} className="grid gap-3.5 sm:grid-cols-2">
            <input type="hidden" name="id" value={year.id} />
            <div>
              <label className="label">ชื่อที่แสดงให้นักเรียนเห็น</label>
              <input name="label" defaultValue={year.label} className="input" />
            </div>
            <div>
              <label className="label">ให้เวลาชำระเงิน (นาที)</label>
              <input name="hold_minutes" type="number" min={30} step={30} defaultValue={year.hold_minutes} className="input tnum" />
              <p className="pt-1 text-xs text-slate-500">
                ตอนนี้ = {Math.round(year.hold_minutes / 60)} ชั่วโมง
              </p>
            </div>
            <div>
              <label className="label">เปิดให้สั่งจองตั้งแต่</label>
              <input name="order_open_at" type="datetime-local" defaultValue={iso(year.order_open_at)} className="input tnum" />
            </div>
            <div>
              <label className="label">ปิดรับสั่งจองวันที่</label>
              <input name="order_close_at" type="datetime-local" defaultValue={iso(year.order_close_at)} className="input tnum" />
            </div>
            <div>
              <label className="label">วันนัดรับของ</label>
              <input name="pickup_date" type="date" defaultValue={ymd(year.pickup_date)} className="input tnum" />
            </div>
            <div className="sm:col-span-2"><button className="btn-primary">บันทึกปีการศึกษา</button></div>
          </form>
        </Card>
      )}

      <Card title="บัญชีพร้อมเพย์ (ใช้สร้าง QR)" desc="ยอดเงินจะถูกล็อกให้ตรงกับใบสั่งจองโดยอัตโนมัติ">
        <form action={savePromptPayAction} className="grid gap-3.5 sm:grid-cols-3">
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
            <input name="target" inputMode="numeric" defaultValue={pp.value.target ?? ""} className="input tnum" placeholder="เช่น 0812345678" required />
          </div>
          <div>
            <label className="label">ชื่อบัญชีที่แสดง</label>
            <input name="name" defaultValue={pp.value.name ?? ""} className="input" placeholder="กิจกรรมส่งเสริมสหการ วท.สุราษฎร์ธานี" />
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
            <button className="btn-primary">บันทึกพร้อมเพย์</button>
            {pp.value.target === "0000000000" && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-sm font-semibold text-red-700">
                <IconAlert size={16} />
                <span>ยังเป็นเลขตัวอย่าง QR ยังโอนเงินจริงไม่ได้</span>
              </span>
            )}
          </div>
        </form>
      </Card>

      <Card title="ไฟล์สลิปโอนเงิน" desc="จำกัดขนาดและชนิดไฟล์ที่ผู้ปกครองอัปโหลดได้">
        <form action={saveSlipSettingAction} className="grid gap-3.5 sm:grid-cols-2">
          <div>
            <label className="label">ขนาดไฟล์สูงสุด (MB)</label>
            <input name="max_size_mb" type="number" min={1} max={20} defaultValue={slip.value.max_size_mb ?? 5} className="input tnum" />
          </div>
          <div>
            <span className="label">ชนิดไฟล์ที่รับ</span>
            <div className="flex flex-wrap gap-4 pt-2 text-sm font-medium">
              {FILE_TYPES.map((t) => (
                <label key={t.v} className="flex items-center gap-2">
                  <input type="checkbox" name="accept" value={t.v} defaultChecked={accept.includes(t.v)} className="h-4 w-4 accent-blue-700" />
                  {t.l}
                </label>
              ))}
            </div>
          </div>
          <div className="sm:col-span-2"><button className="btn-primary">บันทึกการตั้งค่าสลิป</button></div>
        </form>
      </Card>

      <Card title="การแจ้งเตือน" desc="เตือนผู้ปกครองก่อนใบสั่งจองหมดเวลา">
        <form action={saveNotifySettingAction} className="grid gap-3.5 sm:grid-cols-2">
          <div>
            <label className="label">เตือนก่อนหมดเวลา (ชั่วโมง)</label>
            <input
              name="before_expire_hours" type="number" min={1} max={72}
              defaultValue={Math.round((notify.value.before_expire_minutes ?? 360) / 60)} className="input tnum"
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
        <form action={saveLoginSettingAction} className="grid gap-3.5 sm:grid-cols-2">
          <div>
            <label className="label">กรอกผิดได้กี่ครั้ง</label>
            <input name="max_fail" type="number" min={3} max={20} defaultValue={login.value.max_fail ?? 5} className="input tnum" />
          </div>
          <div>
            <label className="label">ล็อกนาน (นาที)</label>
            <input name="lock_minutes" type="number" min={1} max={240} defaultValue={login.value.lock_minutes ?? 15} className="input tnum" />
          </div>
          <div className="sm:col-span-2"><button className="btn-primary">บันทึกความปลอดภัย</button></div>
        </form>
      </Card>
      </div>

      <details className="card">
        <summary className="cursor-pointer text-base font-bold text-slate-700 hover:text-blue-800">
          โหมดขั้นสูง: แก้ค่าเป็น JSON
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
              <label className="label text-sm">
                {key} <span className="font-normal text-slate-400">· แก้ล่าสุด {thaiDateTime(v.updated_at)}</span>
              </label>
              <textarea name="value" rows={3} defaultValue={JSON.stringify(v.value, null, 2)} className="input font-mono text-sm" />
              <button className="btn-ghost btn-sm">บันทึก {key}</button>
            </form>
          ))}
        </div>
      </details>
    </div>
  );
}
