import { query } from "@/lib/db";
import { IconPlus, IconX } from "@/components/icons";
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
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
        สินค้า / ไซซ์ <span className="tnum text-slate-500">({rows.length})</span>
      </h1>

      <details className="card">
        <summary className="flex cursor-pointer items-center gap-2 text-base font-bold text-blue-800">
          <IconPlus size={18} />
          <span>เพิ่มสินค้าใหม่</span>
        </summary>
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
          <label className="flex items-end gap-2 pb-3 text-sm font-semibold text-slate-700">
            <input type="checkbox" name="size_required" className="h-4 w-4 accent-blue-700" /> ต้องระบุไซซ์
          </label>
          <input type="hidden" name="is_active" value="true" />
          <div className="sm:col-span-3"><button className="btn-primary">บันทึกสินค้า</button></div>
        </form>
      </details>

      <div className="table-shell max-h-[68vh] overflow-auto">
        <table className="w-full text-left text-sm">
          <thead className="table-head sticky top-0 z-10">
            <tr>
              <th className="px-3 py-2">สินค้า</th>
              <th className="hidden px-3 py-2 md:table-cell">ไซซ์ที่มี</th>
              <th className="hidden px-3 py-2 text-right sm:table-cell">ใช้ในใบสั่งจอง</th>
              <th className="hidden px-3 py-2 text-right sm:table-cell">ถูกสั่งแล้ว</th>
              <th className="px-3 py-2">สถานะ</th>
              <th className="w-0 px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className={`table-row align-top ${p.is_active ? "" : "bg-slate-50 opacity-70"}`}>
                <td className="px-3 py-2">
                  <div className="font-semibold text-slate-900">{p.name_th}</div>
                  <div className="text-xs text-slate-500">{p.sku} · {KIND_LABEL[p.size_kind]} · ต่อ {p.unit}</div>
                  <div className="tnum text-xs text-slate-500 sm:hidden">ใช้ {p.in_catalogs} ใบ · สั่งแล้ว {p.used}</div>
                </td>
                <td className="hidden max-w-64 truncate px-3 py-2 md:table-cell" title={p.sizes.map((s) => s.label).join(", ")}>
                  {p.sizes.length ? (
                    <span className="text-sm text-slate-700">
                      {p.sizes.length > 6
                        ? `${p.sizes[0].label}–${p.sizes[p.sizes.length - 1].label} (${p.sizes.length} ไซซ์)`
                        : p.sizes.map((s) => s.label).join(", ")}
                    </span>
                  ) : (
                    <span className="text-sm text-slate-400">—</span>
                  )}
                </td>
                <td className="tnum hidden whitespace-nowrap px-3 py-2 text-right sm:table-cell">{p.in_catalogs} ใบ</td>
                <td className="tnum hidden whitespace-nowrap px-3 py-2 text-right sm:table-cell">{p.used} รายการ</td>
                <td className="px-3 py-2">
                  {p.is_active ? (
                    <span className="badge border-emerald-200 bg-emerald-50 text-emerald-800">เปิดใช้</span>
                  ) : (
                    <span className="badge border-slate-200 bg-slate-100 text-slate-600">ปิดใช้</span>
                  )}
                </td>
                <td className="relative px-3 py-2">
                  <details>
                    <summary className="btn-ghost btn-sm inline-flex cursor-pointer">แก้ไข</summary>
                    <div className="absolute right-2 z-20 mt-2.5 w-80 max-w-[85vw] space-y-3 shadow-lg rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                      <form action={saveProductAction} className="space-y-2">
                        <input type="hidden" name="id" value={p.id} />
                        <div><label className="label text-xs">ชื่อสินค้า</label><input name="name_th" defaultValue={p.name_th} className="input btn-sm" /></div>
                        <div className="flex gap-2">
                          <div className="flex-1"><label className="label text-xs">SKU</label><input name="sku" defaultValue={p.sku ?? ""} className="input btn-sm" /></div>
                          <div className="w-24"><label className="label text-xs">หน่วย</label><input name="unit" defaultValue={p.unit} className="input btn-sm" /></div>
                        </div>
                        <div>
                          <label className="label text-xs">ประเภทไซซ์</label>
                          <select name="size_kind" defaultValue={p.size_kind} className="input btn-sm">
                            <option value="NONE">ไม่มีไซซ์</option><option value="LETTER">ไซซ์ตัวอักษร</option><option value="NUMBER">เบอร์</option>
                          </select>
                        </div>
                        <div className="flex gap-4 text-sm">
                          <label className="flex items-center gap-1.5"><input type="checkbox" name="size_required" defaultChecked={p.size_required} className="h-4 w-4 accent-blue-700" /> บังคับไซซ์</label>
                          <label className="flex items-center gap-1.5"><input type="checkbox" name="is_active" defaultChecked={p.is_active} className="h-4 w-4 accent-blue-700" /> เปิดใช้</label>
                        </div>
                        <button className="btn-primary btn-sm w-full">บันทึก</button>
                      </form>

                      <div className="border-t border-slate-200 pt-2.5">
                        <div className="label text-xs">ไซซ์ (กดเพื่อลบ)</div>
                        <div className="flex flex-wrap gap-1.5">
                          {p.sizes.map((s) => (
                            <form key={s.id} action={deleteSizeAction}>
                              <input type="hidden" name="id" value={s.id} />
                              <button className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-sm font-medium hover:border-red-300 hover:bg-red-50 hover:text-red-700">
                                <span>{s.label}</span>
                                <IconX size={13} />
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

                      <form action={deleteProductAction} className="border-t border-slate-200 pt-2.5">
                        <input type="hidden" name="id" value={p.id} />
                        <button className="btn-danger btn-sm w-full">ลบสินค้านี้</button>
                        <p className="pt-1 text-xs text-slate-500">ถ้ามีคนสั่งไปแล้ว ระบบจะปิดใช้งานแทน</p>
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
