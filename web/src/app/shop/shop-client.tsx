"use client";

import { useActionState, useMemo, useState } from "react";
import { placeOrderAction } from "../actions";
import type { CatalogItemRow } from "@/lib/orders";

const money = (n: number) => n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type Line = { qty: number; size: string | null };

export default function ShopClient({ items }: { items: CatalogItemRow[] }) {
  const [lines, setLines] = useState<Record<number, Line>>(() => {
    const init: Record<number, Line> = {};
    for (const it of items) if (it.is_required) init[it.catalog_item_id] = { qty: 1, size: null };
    return init;
  });
  const [confirm, setConfirm] = useState(false);
  const [warn, setWarn] = useState<string | null>(null);
  const [state, action, pending] = useActionState(placeOrderAction, null as { error?: string } | null);

  const setQty = (it: CatalogItemRow, qty: number) =>
    setLines((p) => {
      const next = { ...p };
      if (qty <= 0) delete next[it.catalog_item_id];
      else next[it.catalog_item_id] = { qty: Math.min(qty, it.max_qty), size: p[it.catalog_item_id]?.size ?? null };
      return next;
    });

  const setSize = (id: number, size: string) =>
    setLines((p) => ({ ...p, [id]: { qty: p[id]?.qty ?? 1, size } }));

  const chosen = useMemo(
    () =>
      items
        .filter((it) => lines[it.catalog_item_id]?.qty)
        .map((it) => ({ it, line: lines[it.catalog_item_id] })),
    [items, lines],
  );
  const total = chosen.reduce((s, { it, line }) => s + Number(it.unit_price) * line.qty, 0);

  const review = () => {
    if (!chosen.length) return setWarn("กรุณาเลือกอย่างน้อย 1 รายการ");
    const missingSize = chosen.find(({ it, line }) => it.size_required && !line.size);
    if (missingSize) return setWarn(`กรุณาเลือกไซซ์ของ "${missingSize.it.product_name}"`);
    const missingRequired = items.find((it) => it.is_required && !lines[it.catalog_item_id]?.qty);
    if (missingRequired) return setWarn(`"${missingRequired.product_name}" เป็นรายการที่ต้องสั่งทุกคน`);
    setWarn(null);
    setConfirm(true);
  };

  return (
    <>
      <div className="space-y-3">
        {items.map((it) => {
          const line = lines[it.catalog_item_id];
          const price = Number(it.unit_price);
          return (
            <div
              key={it.catalog_item_id}
              className={`card ${line?.qty ? "border-blue-500 ring-2 ring-blue-100" : ""}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-[60%] flex-1">
                  <div className="text-xl font-bold leading-snug text-slate-900">
                    {it.is_required && <span className="mr-1 text-red-600">*</span>}
                    {it.product_name}
                  </div>
                  <div className="mt-1 text-lg text-slate-700">
                    ราคา {money(price)} บาท / {it.unit}
                  </div>
                  {it.note && <div className="text-base text-amber-700">{it.note}</div>}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="ลดจำนวน"
                    onClick={() => setQty(it, (line?.qty ?? 0) - 1)}
                    className="h-14 w-14 rounded-xl border-2 border-slate-300 bg-white text-3xl font-bold text-slate-700 active:scale-95"
                  >
                    −
                  </button>
                  <div className="w-14 text-center text-3xl font-bold">{line?.qty ?? 0}</div>
                  <button
                    type="button"
                    aria-label="เพิ่มจำนวน"
                    onClick={() => setQty(it, (line?.qty ?? 0) + 1)}
                    className="h-14 w-14 rounded-xl bg-blue-700 text-3xl font-bold text-white active:scale-95"
                  >
                    +
                  </button>
                </div>
              </div>

              {!!line?.qty && it.sizes.length > 0 && (
                <div className="mt-4 border-t border-slate-200 pt-4">
                  <div className="label">
                    เลือก{it.size_kind === "LETTER" ? "ไซซ์" : "เบอร์"}
                    {it.size_required && <span className="text-red-600"> *</span>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {it.sizes.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSize(it.catalog_item_id, s)}
                        className={`min-w-16 rounded-xl border-2 px-4 py-3 text-xl font-bold ${
                          line.size === s
                            ? "border-blue-700 bg-blue-700 text-white"
                            : "border-slate-300 bg-white text-slate-700"
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!!line?.qty && (
                <div className="mt-3 text-right text-xl font-bold text-blue-900">
                  รวม {money(price * line.qty)} บาท
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* แถบรวมเงินติดขอบล่าง */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t-4 border-blue-700 bg-white p-4 shadow-2xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
          <div>
            <div className="text-base text-slate-600">รวมทั้งสิ้น ({chosen.length} รายการ)</div>
            <div className="text-3xl font-bold text-blue-900">{money(total)} บาท</div>
          </div>
          <button type="button" onClick={review} className="btn-primary flex-1 max-w-xs">
            ตรวจสอบรายการ
          </button>
        </div>
        {warn && <p className="mx-auto max-w-4xl pt-2 text-lg font-semibold text-red-700">{warn}</p>}
      </div>

      {/* ป๊อปอัปทวนรายการ */}
      {confirm && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-6">
          <div className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-6 sm:rounded-3xl">
            <h2 className="text-2xl font-bold text-blue-900">ทวนรายการก่อนยืนยัน</h2>
            <p className="mb-4 text-lg text-slate-600">กรุณาตรวจสอบจำนวนและไซซ์ให้ถูกต้อง</p>

            <ul className="divide-y divide-slate-200 border-y border-slate-200">
              {chosen.map(({ it, line }) => (
                <li key={it.catalog_item_id} className="flex justify-between gap-3 py-3">
                  <div>
                    <div className="text-lg font-semibold">{it.product_name}</div>
                    <div className="text-base text-slate-600">
                      {line.size ? `ไซซ์/เบอร์ ${line.size} · ` : ""}
                      {line.qty} {it.unit} × {money(Number(it.unit_price))}
                    </div>
                  </div>
                  <div className="whitespace-nowrap text-lg font-bold">
                    {money(Number(it.unit_price) * line.qty)}
                  </div>
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-between py-4 text-2xl font-bold text-blue-900">
              <span>รวมทั้งสิ้น</span>
              <span>{money(total)} บาท</span>
            </div>

            {state?.error && (
              <p className="mb-3 rounded-xl border-2 border-red-300 bg-red-50 p-3 text-lg text-red-800">
                {state.error}
              </p>
            )}

            <form action={action} className="space-y-3">
              <input
                type="hidden"
                name="cart"
                value={JSON.stringify(
                  chosen.map(({ it, line }) => ({
                    catalogItemId: it.catalog_item_id,
                    qty: line.qty,
                    size: line.size,
                  })),
                )}
              />
              <button type="submit" className="btn-ok w-full" disabled={pending}>
                {pending ? "กำลังบันทึก..." : "ยืนยัน และไปหน้าชำระเงิน"}
              </button>
              <button type="button" onClick={() => setConfirm(false)} className="btn-ghost w-full">
                กลับไปแก้ไข
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
