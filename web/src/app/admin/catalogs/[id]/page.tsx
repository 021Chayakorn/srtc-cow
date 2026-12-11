import Link from "next/link";
import { notFound } from "next/navigation";
import { query, one, baht } from "@/lib/db";
import { IconArrowLeft, IconPlus } from "@/components/icons";
import {
  saveCatalogItemAction, deleteCatalogItemAction,
  toggleRequiredAction, setAllRequiredAction,
} from "../../actions";

export default async function CatalogDetail({ params }: PageProps<"/admin/catalogs/[id]">) {
  const { id } = await params;
  const catalogId = Number(id);
  const cat = await one<{ id: number; code: string; name_th: string }>(
    `SELECT id, code, name_th FROM catalog WHERE id=$1`, [catalogId],
  );
  if (!cat) notFound();

  const items = await query<{
    id: number; product_id: number; name_th: string; unit_price: string; line_no: number;
    is_required: boolean; note: string | null; max_qty: number; is_active: boolean;
  }>(
    `SELECT ci.id, ci.product_id, p.name_th, ci.unit_price, ci.line_no, ci.is_required, ci.note, ci.max_qty, ci.is_active
       FROM catalog_item ci JOIN product p ON p.id=ci.product_id
      WHERE ci.catalog_id=$1 ORDER BY ci.line_no`,
    [catalogId],
  );
  const products = await query<{ id: number; name_th: string }>(
    `SELECT id, name_th FROM product WHERE is_active AND id NOT IN
       (SELECT product_id FROM catalog_item WHERE catalog_id=$1) ORDER BY name_th`,
    [catalogId],
  );
  const active = items.filter((i) => i.is_active);
  const total = active.reduce((s, i) => s + Number(i.unit_price), 0);
  const required = active.filter((i) => i.is_required);
  const requiredTotal = required.reduce((s, i) => s + Number(i.unit_price), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{cat.name_th}</h1>
          <p className="text-sm text-slate-600">
            รวมราคาทุกรายการ <b className="tnum text-blue-900">{baht(total)} บาท</b>
            {" · "}บังคับซื้อ <b className="tnum text-red-700">{required.length}</b> รายการ
            {" "}(<b className="tnum text-red-700">{baht(requiredTotal)} บาท</b> ที่นักเรียนต้องจ่ายอย่างน้อย)
          </p>
        </div>
        <Link href="/admin/catalogs" className="btn-ghost btn-sm">
          <IconArrowLeft size={16} />
          <span>กลับ</span>
        </Link>
      </div>

      <div className="card flex flex-wrap items-center gap-3 py-3">
        <span className="text-sm font-semibold text-slate-700">บังคับซื้อ:</span>
        {required.length === 0 ? (
          <span className="text-sm text-slate-500">ยังไม่ได้ตั้งรายการบังคับซื้อ — กดปุ่ม “บังคับซื้อ” ที่รายการด้านล่าง</span>
        ) : (
          <span className="flex flex-wrap gap-1.5">
            {required.map((i) => (
              <span key={i.id} className="badge bg-red-100 text-red-800">{i.name_th}</span>
            ))}
          </span>
        )}
        <span className="ml-auto flex gap-2">
          <form action={setAllRequiredAction}>
            <input type="hidden" name="catalog_id" value={catalogId} />
            <input type="hidden" name="value" value="true" />
            <button className="btn-ghost btn-sm">บังคับทั้งใบ</button>
          </form>
          <form action={setAllRequiredAction}>
            <input type="hidden" name="catalog_id" value={catalogId} />
            <input type="hidden" name="value" value="false" />
            <button className="btn-ghost btn-sm">ยกเลิกบังคับทั้งใบ</button>
          </form>
        </span>
      </div>

      <ul className="table-shell max-h-[62vh] divide-y divide-slate-100 overflow-y-auto">
        {items.map((i) => (
          <li key={i.id} className={`flex flex-col gap-2 px-3 py-2.5 md:flex-row md:items-center ${i.is_active ? "" : "opacity-50"}`}>
            <div className="flex min-w-0 items-baseline gap-2 md:w-64 md:flex-none">
              <span className="tnum w-6 shrink-0 text-right text-sm text-slate-400">{i.line_no}</span>
              <span className="truncate font-semibold text-slate-900" title={i.name_th}>
                {i.is_required && <span className="mr-0.5 font-bold text-red-600" title="บังคับซื้อ">*</span>}
                {i.name_th}
              </span>
            </div>
            <form action={saveCatalogItemAction} className="flex flex-1 flex-wrap items-center gap-2 pl-8 md:pl-0">
              <input type="hidden" name="id" value={i.id} />
              <input type="hidden" name="catalog_id" value={catalogId} />
              <label className="flex items-center gap-1 text-xs text-slate-500">
                ราคา
                <input name="unit_price" type="number" step="0.01" defaultValue={i.unit_price} className="input btn-sm tnum w-24" />
              </label>
              <label className="flex items-center gap-1 text-xs text-slate-500">
                สูงสุด
                <input name="max_qty" type="number" min={1} defaultValue={i.max_qty} className="input btn-sm tnum w-16" />
              </label>
              <input type="hidden" name="is_required" value={i.is_required ? "on" : ""} />
              <input name="note" defaultValue={i.note ?? ""} placeholder="หมายเหตุ" className="input btn-sm w-36 min-w-0 flex-1" />
              <button className="btn-primary btn-sm">บันทึก</button>
            </form>
            <form action={toggleRequiredAction} className="pl-8 md:pl-0">
              <input type="hidden" name="id" value={i.id} />
              <input type="hidden" name="catalog_id" value={catalogId} />
              <button
                className={`btn-sm w-36 ${i.is_required ? "btn-danger" : "btn-ghost"}`}
                title={i.is_required ? "กดเพื่อยกเลิกบังคับซื้อ" : "กดเพื่อตั้งเป็นบังคับซื้อ"}
              >
                {i.is_required ? "★ บังคับซื้อ" : "ไม่บังคับ"}
              </button>
            </form>
            <form action={deleteCatalogItemAction} className="pl-8 md:pl-0">
              <input type="hidden" name="id" value={i.id} />
              <input type="hidden" name="catalog_id" value={catalogId} />
              <button className="btn-danger btn-sm">ลบ</button>
            </form>
          </li>
        ))}
      </ul>

      <form action={saveCatalogItemAction} className="card flex flex-wrap items-end gap-3">
        <input type="hidden" name="catalog_id" value={catalogId} />
        <div className="min-w-56 flex-1">
          <label className="label">เพิ่มสินค้าเข้าใบสั่งจองนี้</label>
          <select name="product_id" className="input" required>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name_th}</option>)}
          </select>
        </div>
        <div>
          <label className="label">ราคา (บาท)</label>
          <input name="unit_price" type="number" step="0.01" className="input tnum w-32" required />
        </div>
        <label className="flex items-center gap-2 pb-3 text-sm font-semibold text-slate-700">
          <input type="checkbox" name="is_required" className="h-4 w-4 accent-blue-700" /> บังคับสั่ง
        </label>
        <button className="btn-primary w-full sm:w-auto">
          <IconPlus size={18} />
          <span>เพิ่ม</span>
        </button>
      </form>
    </div>
  );
}
