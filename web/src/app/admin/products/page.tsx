import { query } from "@/lib/db";
import { saveProductAction, deleteProductAction, saveSizeAction, deleteSizeAction } from "../actions";

type P = {
  id: number; sku: string | null; name_th: string; unit: string; size_kind: string;
  size_required: boolean; is_active: boolean; used: number; in_catalogs: number;
  sizes: { id: number; label: string }[];
};

const KIND_LABEL: Record<string, string> = { NONE: "ไม่มีไซซ์", LETTER: "ไซซ์ S M L", NUMBER: "เบอร์", FREE_TEXT: "พิมพ์เอง" };

export default async function AdminProducts() {
  const rows = await query<P>(
    `SELECT p.*, COALESCE((SELECT count(*) FROM order_item WHERE product_id=p.id),0)::int AS used,
            COALESCE((SELECT count(*) FROM catalog_item WHERE product_id=p.id AND is_active),0)::int AS in_catalogs,
            COALESCE(json_agg(json_build_object('id', s.id, 'label', s.label) ORDER BY s.sort_order)
                     FILTER (WHERE s.id IS NOT NULL), '[]') AS sizes
       FROM product p LEFT JOIN product_size s ON s.product_id = p.id
      GROUP BY p.id ORDER BY p.is_active DESC, p.name_th`,
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-blue-900">สินค้า / ไซซ์ ({rows.length} รายการ)</h1>
      </div>

      <details className="rounded-2xl border-2 border-blue-200 bg-blue-50 p-5">
        <summary className="cursor-pointer text-lg font-bold text-blue-900">➕ เพิ่มสินค้าใหม่</summary>
        <form action={saveProductAction} className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2"><label className="label">ชื่อสินค้า</label><input name="name_th" className="input" required /></div>
          <div><label className="label">รหัสสินค้า (SKU)</label><input name="sku" className="input" placeholder="ไม่บังคับ" /></div>
          <div><label className="label">หน่วย</label><input name="unit" className="input" defaultValue="ชิ้น" /></div>
          <div>
            <label className="label">ประเภทไซซ์</label>
            <select name="size_kind" className="input">
              <option value="NONE">ไม่มีไซซ์</option>
              <option value="LETTER">ไซซ์ตัวอักษร (S M L)</option>
              <option value="NUMBER">เบอร์ (ตัวเลข)</option>
            </select>
          </div>
          <label className="flex items-end gap-2 pb-3 text-lg"><input type="checkbox" name="size_required" className="h-5 w-5" /> ต้องระบุไซซ์</label>
          <input type="hidden" name="is_active" value="true" />
          <div className="sm:col-span-3"><button className="btn-primary">บันทึกสินค้า</button></div>
        </form>
      </details>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left text-base">
          <thead className="bg-slate-100 text-slate-700">
            <tr>
              <th className="p-3">สินค้า</th>
              <th className="p-3">ไซซ์ที่มี</th>
              <th className="p-3 text-right">ใช้ในใบสั่งจอง</th>
              <th className="p-3 text-right">ถูกสั่งแล้ว</th>
              <th className="p-3">สถานะ</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className={`border-t border-slate-200 align-top ${p.is_active ? "" : "bg-slate-50 opacity-70"}`}>
                <td className="p-3">
                  <div className="font-semibold">{p.name_th}</div>
                  <div className="text-sm text-slate-500">{p.sku} · {KIND_LABEL[p.size_kind]} · ต่อ {p.unit}</div>
                </td>
                <td className="p-3">
                  {p.sizes.length ? (
                    <span className="text-sm text-slate-700">{p.sizes.map((s) => s.label).join(", ")}</span>
                  ) : (
                    <span className="text-sm text-slate-400">—</span>
                  )}
                </td>
                <td className="p-3 text-right">{p.in_catalogs} ใบ</td>
                <td className="p-3 text-right">{p.used} รายการ</td>
                <td className="p-3">
                  {p.is_active ? <span className="badge bg-green-100 text-green-800">เปิดใช้</span>
                               : <span className="badge bg-slate-200 text-slate-700">ปิดใช้</span>}
                </td>
                <td className="p-3">
                  <details>
                    <summary className="btn-ghost btn-sm inline-flex cursor-pointer">แก้ไข</summary>
                    <div className="mt-3 w-[22rem] space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <form action={saveProductAction} className="space-y-2">
                        <input type="hidden" name="id" value={p.id} />
                        <div><label className="label text-base">ชื่อสินค้า</label><input name="name_th" defaultValue={p.name_th} className="input btn-sm" /></div>
                        <div className="flex gap-2">
                          <div className="flex-1"><label className="label text-base">SKU</label><input name="sku" defaultValue={p.sku ?? ""} className="input btn-sm" /></div>
                          <div className="w-24"><label className="label text-base">หน่วย</label><input name="unit" defaultValue={p.unit} className="input btn-sm" /></div>
                        </div>
                        <div>
                          <label className="label text-base">ประเภทไซซ์</label>
                          <select name="size_kind" defaultValue={p.size_kind} className="input btn-sm">
                            <option value="NONE">ไม่มีไซซ์</option><option value="LETTER">ไซซ์ตัวอักษร</option><option value="NUMBER">เบอร์</option>
                          </select>
                        </div>
                        <div className="flex gap-4 text-base">
                          <label className="flex items-center gap-2"><input type="checkbox" name="size_required" defaultChecked={p.size_required} className="h-4 w-4" /> บังคับเลือกไซซ์</label>
                          <label className="flex items-center gap-2"><input type="checkbox" name="is_active" defaultChecked={p.is_active} className="h-4 w-4" /> เปิดใช้</label>
                        </div>
                        <button className="btn-primary btn-sm w-full">บันทึก</button>
                      </form>

                      <div className="border-t border-slate-300 pt-3">
                        <div className="label text-base">ไซซ์ (กดที่ไซซ์เพื่อลบ)</div>
                        <div className="flex flex-wrap gap-2">
                          {p.sizes.map((s) => (
                            <form key={s.id} action={deleteSizeAction}>
                              <input type="hidden" name="id" value={s.id} />
                              <button className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-base hover:bg-red-50 hover:text-red-700">
                                {s.label} ✕
                              </button>
                            </form>
                          ))}
                          <form action={saveSizeAction} className="flex items-center gap-1">
                            <input type="hidden" name="product_id" value={p.id} />
                            <input name="label" placeholder="เพิ่มไซซ์" className="input btn-sm w-24" />
                            <button className="btn-ghost btn-sm">เพิ่ม</button>
                          </form>
                        </div>
                      </div>

                      <form action={deleteProductAction} className="border-t border-slate-300 pt-3">
                        <input type="hidden" name="id" value={p.id} />
                        <button className="btn-danger btn-sm w-full">ลบสินค้านี้</button>
                        <p className="pt-1 text-sm text-slate-500">ถ้ามีคนสั่งไปแล้ว ระบบจะปิดใช้งานแทนการลบ</p>
                      </form>
                    </div>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
