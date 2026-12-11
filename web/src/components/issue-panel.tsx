import { thaiDateTime } from "@/lib/db";
import { issueItemsAction } from "@/app/staff/actions";
import { IconPackage } from "./icons";

type Item = { id: number; product_name: string; size_label: string | null; qty: number; issued_qty: number };
type Pickup = {
  id: number;
  scanned_at: string;
  is_partial: boolean;
  note: string | null;
  staff_name: string | null;
  items: { name: string; size: string | null; qty: number }[];
};

/**
 * จ่ายของรายชิ้น — ค่าเริ่มต้น = จ่ายครบที่ค้าง ถ้าของบางอย่างไม่มีให้ลดจำนวนลง
 * แสดง สั่ง / จ่ายแล้ว / ค้าง และประวัติการจ่ายแต่ละครั้ง
 */
export function IssuePanel({
  orderId,
  status,
  items,
  history,
  canIssue,
}: {
  orderId: number;
  status: string;
  items: Item[];
  history: Pickup[];
  canIssue: boolean;
}) {
  if (status !== "PAID" && status !== "PICKED_UP") return null;
  const ordered = items.reduce((s, i) => s + i.qty, 0);
  const issued = items.reduce((s, i) => s + i.issued_qty, 0);
  const left = ordered - issued;
  const open = canIssue && status === "PAID" && left > 0;

  return (
    <section className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <IconPackage size={18} className="text-blue-700" />
          จ่ายของ
        </h2>
        {left === 0 ? (
          <span className="badge border-emerald-200 bg-emerald-50 text-emerald-800">จ่ายครบแล้ว {issued} ชิ้น</span>
        ) : issued > 0 ? (
          <span className="badge border-amber-300 bg-amber-50 text-amber-900">
            จ่ายแล้ว {issued}/{ordered} · ค้าง {left} ชิ้น
          </span>
        ) : (
          <span className="badge border-slate-200 bg-slate-100 text-slate-700">ยังไม่ได้จ่าย ({ordered} ชิ้น)</span>
        )}
      </div>

      <form action={issueItemsAction} className="space-y-3">
        <input type="hidden" name="orderId" value={orderId} />
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
          {items.map((i) => {
            const rem = i.qty - i.issued_qty;
            return (
              <li key={i.id} className={`flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 ${rem === 0 ? "bg-emerald-50/60" : ""}`}>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-slate-900">
                    {i.product_name}
                    {i.size_label && <span className="ml-1.5 rounded bg-blue-50 px-1.5 py-0.5 text-xs font-bold text-blue-800">{i.size_label}</span>}
                  </div>
                  <div className="tnum text-xs text-slate-500">
                    สั่ง {i.qty} · จ่ายแล้ว {i.issued_qty}
                    {rem > 0 ? <b className="ml-1 text-amber-700">· ค้าง {rem}</b> : <b className="ml-1 text-emerald-700">· ครบ ✓</b>}
                  </div>
                </div>
                {open && rem > 0 && (
                  <label className="flex items-center gap-1.5 text-sm text-slate-600">
                    จ่ายตอนนี้
                    <input
                      type="number"
                      name={`give_${i.id}`}
                      min={0}
                      max={rem}
                      defaultValue={rem}
                      inputMode="numeric"
                      className="input btn-sm tnum w-16 text-center"
                      aria-label={`จำนวนที่จ่าย ${i.product_name}`}
                    />
                    <span className="tnum text-xs text-slate-500">/ {rem}</span>
                  </label>
                )}
              </li>
            );
          })}
        </ul>

        {open && (
          <>
            <p className="text-xs text-slate-500">
              ใส่ <b>0</b> หรือลดจำนวนในรายการที่ของยังไม่มี — ระบบจะจำว่าค้างอะไร แล้วกลับมาจ่ายต่อได้
            </p>
            <input name="note" placeholder="หมายเหตุ (เช่น เสื้อไซซ์ L หมด นัดรับวันจันทร์)" className="input btn-sm" />
            <button className="btn-primary w-full">
              <IconPackage size={18} />
              <span>บันทึกการจ่ายของ</span>
            </button>
          </>
        )}
      </form>

      {history.length > 0 && (
        <details className="text-sm" open={issued > 0 && left > 0}>
          <summary className="cursor-pointer font-semibold text-slate-700">ประวัติการจ่าย ({history.length} ครั้ง)</summary>
          <ul className="mt-2 space-y-1.5">
            {history.map((h) => (
              <li key={h.id} className="rounded-lg bg-slate-50 px-3 py-2">
                <div className="flex flex-wrap justify-between gap-x-2 text-xs text-slate-500">
                  <span className="tnum">{thaiDateTime(h.scanned_at)}</span>
                  <span>
                    {h.staff_name ?? "-"}
                    {h.is_partial && <b className="ml-1.5 text-amber-700">ไม่ครบ</b>}
                  </span>
                </div>
                <div className="text-slate-800">
                  {h.items.length
                    ? h.items.map((it) => `${it.name}${it.size ? ` (${it.size})` : ""} ×${it.qty}`).join(", ")
                    : "จ่ายครบทั้งใบ (บันทึกแบบเดิม)"}
                </div>
                {h.note && <div className="text-xs text-amber-800">หมายเหตุ: {h.note}</div>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
