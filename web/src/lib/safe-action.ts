import "server-only";
import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";

/** แปลง error ให้เป็นข้อความภาษาไทยที่ผู้ใช้อ่านเข้าใจ */
export function friendlyError(e: unknown): string {
  const code = (e as { code?: string } | null)?.code;
  if (code === "23505") return "ข้อมูลซ้ำกับที่มีอยู่แล้ว (เช่น รหัสหรือชื่อผู้ใช้ซ้ำ)";
  if (code === "23503") return "ทำรายการไม่ได้ เพราะข้อมูลนี้ถูกใช้งานอยู่";
  if (code === "23514" || code === "22P02") return "ข้อมูลที่กรอกไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง";
  const msg = e instanceof Error ? e.message : "";
  if (msg === "FORBIDDEN") return "บัญชีนี้ไม่มีสิทธิ์ทำรายการนี้";
  // ข้อความที่เราเขียนเอง (ภาษาไทย) แสดงได้เลย, ข้อความระบบภาษาอังกฤษไม่แสดงให้ผู้ใช้
  if (/[฀-๿]/.test(msg)) return msg.slice(0, 300);
  return "ทำรายการไม่สำเร็จ กรุณาลองใหม่อีกครั้ง หากยังไม่ได้ให้ติดต่อผู้ดูแลระบบ";
}

/** URL หน้าที่ผู้ใช้กดมา (same-origin) พร้อมพารามิเตอร์ใหม่ — ใช้ redirect กลับหลังทำรายการ */
export async function backWith(params: Record<string, string>) {
  const h = await headers();
  const host = h.get("host");
  let path = "/";
  try {
    const ref = new URL(h.get("referer") ?? "");
    if (!host || ref.host === host) path = ref.pathname + ref.search;
  } catch {}
  const u = new URL(path, "http://x");
  for (const k of ["flash", "receipt"]) u.searchParams.delete(k);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  return u.pathname + u.search;
}

async function backUrl(param: string, value: string) {
  const h = await headers();
  const host = h.get("host");
  let path = "/";
  try {
    const ref = new URL(h.get("referer") ?? "");
    if (!host || ref.host === host) path = ref.pathname + ref.search;
  } catch {}
  const u = new URL(path, "http://x");
  u.searchParams.delete("flash");
  u.searchParams.delete("flash_ok");
  u.searchParams.set(param, value);
  return u.pathname + u.search;
}

/**
 * ห่อ Server Action ของฟอร์ม: ถ้าทำไม่สำเร็จจะกลับมาหน้าเดิมพร้อมข้อความแจ้งเตือน (?flash=...)
 * แทนการหลุดไปหน้า "เกิดข้อผิดพลาด" — หมดเวลาเข้าสู่ระบบจะพาไปหน้าเข้าสู่ระบบ
 */
export function guard(fn: (form: FormData) => Promise<unknown>) {
  return async function guarded(form: FormData): Promise<void> {
    try {
      await fn(form);
    } catch (e) {
      unstable_rethrow(e); // ปล่อย redirect()/notFound() ตามปกติ
      if (e instanceof Error && e.message === "UNAUTHENTICATED") redirect("/staff/login?expired=1");
      console.error("[action]", fn.name, e);
      redirect(await backUrl("flash", friendlyError(e)));
    }
  };
}

/** สำหรับ action ที่ใช้กับ useActionState: error ที่ไม่คาดคิดจะกลายเป็น { error } แสดงในฟอร์ม */
export function guardState<R>(fn: (prev: unknown, form: FormData) => Promise<R>) {
  return async function guardedState(prev: unknown, form: FormData): Promise<R | { error: string }> {
    try {
      return await fn(prev, form);
    } catch (e) {
      unstable_rethrow(e);
      console.error("[action]", fn.name, e);
      return { error: friendlyError(e) };
    }
  };
}
