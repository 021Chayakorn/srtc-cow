import Link from "next/link";
import { notFound } from "next/navigation";
import { query, one, baht } from "@/lib/db";
import { IconArrowLeft, IconPlus } from "@/components/icons";
import { saveCatalogItemAction, deleteCatalogItemAction } from "../../actions";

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
  const total = items.filter((i) => i.is_active).reduce((s, i) => s + Number(i.unit_price), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{cat.name_th}</h1>
          <p className="text-sm text-slate-600">
            รวมราคาทุกรายการ <b className="tnum text-blue-900">{baht(total)} บาท</b>
          </p>
        </div>
        <Link href="/admin/catalogs" className="btn-ghost btn-sm">
          <IconArrowLeft size={16} />
          <span>กลับ</span>
        </Link>
      </div>

      <div className="table-shell overflow-x-auto">
        <table className="w-full text-left text-sm sm:text-base">
          <thead className="table-head">
            <tr>
              <th className="p-3">ที่</th>
              <th className="p-3">สินค้า</th>
              <th className="p-3">ราคา</th>
              <th className="p-3">สั่งสูงสุด</th>
              <th className="p-3">บังคับ</th>
              <th className="p-3">หมายเหตุ</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id} className={`table-row ${i.is_active ? "" : "opacity-50"}`}>
                <td className="tnum p-3 text-slate-500">{i.line_no}</td>
                <td className="p-3 font-semibold text-slate-900">{i.name_th}</td>
                <td colSpan={4} className="p-2">
                  <form action={saveCatalogItemAction} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={i.id} />
                    <input type="hidden" name="catalog_id" value={catalogId} />
                    <input name="unit_price" type="number" step="0.01" defaultValue={i.unit_price} className="input btn-sm tnum w-28" />
                    <input name="max_qty" type="number" min={1} defaultValue={i.max_qty} className="input btn-sm tnum w-20" />
                    <label className="flex items-center gap-1.5 px-1 text-sm">
                      <input type="checkbox" name="is_required" defaultChecked={i.is_required} className="h-4 w-4 accent-blue-700" /> บังคับ
                    </label>
                    <input name="note" defaultValue={i.note ?? ""} placeholder="หมายเหตุ" className="input btn-sm w-48" />
                    <button className="btn-primary btn-sm">บันทึก</button>
                  </form>
                </td>
                <td className="p-3 text-right">
                  <form action={deleteCatalogItemAction}>
                    <input type="hidden" name="id" value={i.id} />
                    <input type="hidden" name="catalog_id" value={catalogId} />
                    <button className="btn-danger btn-sm">ลบ</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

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
