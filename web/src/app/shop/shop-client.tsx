"use client";

import { useActionState, useMemo, useState } from "react";
import { placeOrderAction } from "../actions";
import type { CatalogItemRow } from "@/lib/orders";
import { IconAlert, IconCheck, IconMinus, IconPlus } from "@/components/icons";

const money = (n: number) => n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type Line = { qty: number; size: string | null };

export default function ShopClient({
  items,
  initial,
  editOrderNo,
  enforceRequired = true,
}: {
  items: CatalogItemRow[];
  /** รายการเดิม (โหมดแก้ไข) */
  initial?: Record<number, Line>;
  editOrderNo?: string;
  /** บังคับรายการจำเป็น — เฉพาะบิลแรก ส่วนบิลสั่งเพิ่มเลือกได้อิสระ */
  enforceRequired?: boolean;
}) {
  const [lines, setLines] = useState<Record<number, Line>>(() => {
    if (initial) return { ...initial };
    const init: Record<number, Line> = {};
    if (enforceRequired) for (const it of items) if (it.is_required) init[it.catalog_item_id] = { qty: 1, size: null };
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
  const requiredCount = enforceRequired ? items.filter((it) => it.is_required).length : 0;
  const selectedRequiredCount = chosen.filter(({ it }) => it.is_required).length;
  const sections = [
    {
      id: "required-items",
      title: "รายการจำเป็น",
      description: "รายการที่กำหนดให้ผู้สั่งจองทุกคน",
      items: items.filter((it) => it.is_required),
    },
    {
      id: "optional-items",
      title: "รายการเพิ่มเติม",
      description: "เลือกเพิ่มได้ตามความต้องการ",
      items: items.filter((it) => !it.is_required),
    },
  ].filter((section) => section.items.length > 0);

  const review = () => {
    if (!chosen.length) return setWarn("กรุณาเลือกอย่างน้อย 1 รายการ");
    const missingSize = chosen.find(({ it, line }) => it.size_required && !line.size);
    if (missingSize) return setWarn(`กรุณาเลือกไซซ์ของ "${missingSize.it.product_name}"`);
    const missingRequired = enforceRequired && items.find((it) => it.is_required && !lines[it.catalog_item_id]?.qty);
    if (missingRequired) return setWarn(`"${missingRequired.product_name}" เป็นรายการที่ต้องสั่งทุกคน`);
    setWarn(null);
    setConfirm(true);
  };

  return (
    <>
      <div className="space-y-5">
        {sections.length === 0 ? (
          <p role="status" className="text-center font-semibold text-slate-700">
            ไม่มีรายการสินค้าในแผนกนี้
          </p>
        ) : (
          <div className="space-y-5">
            {sections.map((section) => (
              <section key={section.id} aria-labelledby={section.id} className="space-y-3">
                <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-200 pb-2">
                  <div>
                    <h3 id={section.id} className="text-lg font-bold text-slate-900">{section.title}</h3>
                    <p className="text-sm text-slate-700">{section.description}</p>
                  </div>
                  <span className="tnum text-sm font-semibold text-slate-700">{section.items.length} รายการ</span>
                </div>
                <div className="space-y-3">
                  {section.items.map((it) => {
                    const line = lines[it.catalog_item_id];
                    const price = Number(it.unit_price);
                    const selected = !!line?.qty;
                    const needsSize = selected && it.size_required && !line?.size;

                    return (
                      <div
                        key={it.catalog_item_id}
                        className={`card transition ${selected ? "border-blue-600 bg-white" : ""}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h3 className="text-base font-bold leading-snug text-slate-900 sm:text-lg">
                                {it.product_name}
                              </h3>
                              {enforceRequired && it.is_required && (
                                <span className="rounded bg-red-50 px-1.5 py-0.5 text-xs font-semibold text-red-700">
                                  จำเป็น
                                </span>
                              )}
                            </div>
                            <div className="tnum mt-0.5 text-sm font-medium text-slate-600 sm:text-base">
                              {money(price)} บาท / {it.unit}
                            </div>
                            {it.note && <p className="mt-1 text-xs text-amber-800 sm:text-sm">{it.note}</p>}
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={`ลดจำนวน ${it.product_name}`}
                              onClick={() => setQty(it, (line?.qty ?? 0) - 1)}
                              disabled={!selected}
                              className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-800 active:scale-95 disabled:opacity-30 sm:h-12 sm:w-12"
                            >
                              <IconMinus size={20} />
                            </button>
                            <div className="tnum w-9 text-center text-xl font-bold text-slate-900">
                              {line?.qty ?? 0}
                            </div>
                            <button
                              type="button"
                              aria-label={`เพิ่มจำนวน ${it.product_name}`}
                              onClick={() => setQty(it, (line?.qty ?? 0) + 1)}
                              disabled={(line?.qty ?? 0) >= it.max_qty}
                              className="flex h-11 w-11 items-center justify-center rounded-full border border-blue-900 bg-blue-700 text-white active:scale-95 disabled:opacity-30 sm:h-12 sm:w-12"
                            >
                              <IconPlus size={20} />
                            </button>
                          </div>
                        </div>

                        {selected && it.sizes.length > 0 && (
                          <div className="mt-3 border-t border-slate-100 pt-3">
                            <div className="mb-2 flex items-center justify-between text-sm">
                              <span className="font-semibold text-slate-700">
                                เลือก{it.size_kind === "LETTER" ? "ไซซ์" : "เบอร์"}
                                {it.size_required && <span className="text-red-600"> *</span>}
                              </span>
                              {needsSize && <span className="text-xs font-semibold text-amber-700">ยังไม่ได้เลือก</span>}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {it.sizes.map((s) => {
                                const isPicked = line.size === s;
                                return (
                                  <button
                                    key={s}
                                    type="button"
                                    onClick={() => setSize(it.catalog_item_id, s)}
                                    className={`inline-flex min-h-11 min-w-13 items-center justify-center gap-1 rounded-lg border px-3 text-base font-semibold transition active:scale-95 ${
                                      isPicked
                                        ? "border-blue-700 bg-blue-700 text-white"
                                        : "border-slate-300 bg-white text-slate-800 hover:border-blue-400"
                                    }`}
                                  >
                                    {isPicked && <IconCheck size={15} />}
                                    <span>{s}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {selected && (
                          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-sm">
                            <span className="text-slate-500">
                              {line.qty} {it.unit}
                              {line.size ? ` · ไซซ์ ${line.size}` : ""}
                            </span>
                            <span className="tnum text-base font-bold text-blue-900">
                              {money(price * line.qty)} บาท
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {/* แถบรวมยอดติดขอบล่าง เหมาะกับมือถือ */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white shadow-[0_-4px_20px_rgba(15,23,42,0.08)]">
        <div className="mx-auto max-w-3xl px-4 py-3 sm:px-6">
          {warn && (
            <div role="alert" className="mb-2 flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">
              <IconAlert size={16} className="text-red-600" />
              <span>{warn}</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-700">เลือกแล้ว {chosen.length} รายการ</div>
              <div className="mt-1 flex items-center gap-2">
                {requiredCount > 0 && (
                  <div
                    role="progressbar"
                    aria-label="รายการจำเป็นที่เลือกแล้ว"
                    aria-valuemin={0}
                    aria-valuemax={requiredCount}
                    aria-valuenow={selectedRequiredCount}
                    className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200"
                  >
                    <div
                      className="h-full bg-blue-700"
                      style={{ width: `${(selectedRequiredCount / requiredCount) * 100}%` }}
                    />
                  </div>
                )}
                <span className="text-xs font-medium text-slate-700">
                  {requiredCount > 0
                    ? `รายการจำเป็น ${selectedRequiredCount}/${requiredCount}`
                    : enforceRequired
                      ? "ไม่มีรายการจำเป็น"
                      : "สั่งเพิ่ม เลือกได้ตามต้องการ"}
                </span>
              </div>
              <div className="tnum truncate text-xl font-bold text-slate-900 sm:text-2xl">
                {money(total)} <span className="text-sm font-semibold">บาท</span>
              </div>
            </div>
            <button type="button" onClick={review} className="btn-primary shrink-0 px-5 sm:px-7">
              ตรวจสอบรายการ
            </button>
          </div>
        </div>
      </div>

      {/* ป๊อปอัปทวนรายการ */}
      {confirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          className="fixed inset-0 z-30 flex items-end justify-center bg-slate-950/55 sm:items-center sm:p-6"
        >
          <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6">
            <h2 id="confirm-title" className="text-xl font-bold text-slate-900">
              ทวนรายการก่อนยืนยัน
            </h2>

            <ul className="mt-3 divide-y divide-slate-200 border-y border-slate-200">
              {chosen.map(({ it, line }) => (
                <li key={it.catalog_item_id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-base font-semibold text-slate-900">{it.product_name}</div>
                    <div className="tnum text-sm text-slate-600">
                      {line.size ? `ไซซ์ ${line.size} · ` : ""}
                      {line.qty} {it.unit} × {money(Number(it.unit_price))}
                    </div>
                  </div>
                  <div className="tnum whitespace-nowrap text-base font-bold text-slate-900">
                    {money(Number(it.unit_price) * line.qty)}
                  </div>
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-between py-4 text-xl font-bold text-blue-900">
              <span>รวมทั้งสิ้น</span>
              <span className="tnum">{money(total)} บาท</span>
            </div>

            {state?.error && (
              <p role="alert" className="mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">
                {state.error}
              </p>
            )}

            <form action={action} className="space-y-2.5">
              {editOrderNo && <input type="hidden" name="editOrderNo" value={editOrderNo} />}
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
                <IconCheck size={20} />
                <span>{pending ? "กำลังบันทึก..." : editOrderNo ? "บันทึกการแก้ไข" : "ยืนยัน และไปหน้าชำระเงิน"}</span>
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
