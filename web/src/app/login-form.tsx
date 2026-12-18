"use client";

import { useActionState, useRef, useState } from "react";
import { loginAction } from "./actions";
import { IconAlert } from "@/components/icons";
import NameSearch from "./name-search";

export default function LoginForm({ nameSearch = false }: { nameSearch?: boolean }) {
  const [state, action, pending] = useActionState(loginAction, null as { error?: string } | null);
  const [picked, setPicked] = useState<string | null>(null);
  const codeInput = useRef<HTMLInputElement>(null);

  return (
    <form action={action} className="space-y-4">
      {nameSearch && (
        <>
          <NameSearch
            onPick={(code, name) => {
              setPicked(name);
              if (codeInput.current) codeInput.current.value = code;
              codeInput.current?.focus();
            }}
          />
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="h-px flex-1 bg-slate-200" />
            หรือกรอกรหัสเอง
            <span className="h-px flex-1 bg-slate-200" />
          </div>
        </>
      )}

      <div>
        <label htmlFor="code" className="label">
          รหัสผู้สมัคร 11 หลัก
        </label>
        <input
          ref={codeInput}
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          placeholder="เช่น 20101700005"
          className="input tnum py-3.5 text-center text-2xl font-bold tracking-wider"
          required
        />
        <p className="mt-1.5 text-xs sm:text-sm">
          {picked ? (
            <span className="font-semibold text-green-700">เลือกชื่อ: {picked} — ตรวจรหัสแล้วกรอกเบอร์โทร</span>
          ) : (
            "ดูได้จากใบสมัครเรียน (ตัวเลข 11 หลัก)"
          )}
        </p>
      </div>

      <div>
        <label htmlFor="phone" className="label">
          เบอร์โทรติดต่อ <span className="text-red-600">*</span>
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="08X-XXX-XXXX"
          className="input tnum text-center text-lg"
          pattern="0[0-9\s\-]{8,13}"
          title="ตัวเลข 9–10 หลัก ขึ้นต้นด้วย 0"
          required
        />
        <p className="mt-1.5 text-xs  sm:text-sm">
          จำเป็นต้องกรอก ใช้ยืนยันตัวตนครั้งถัดไปและให้เจ้าหน้าที่ติดต่อกลับ
        </p>
      </div>

      {state?.error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800"
        >
          <IconAlert size={18} className="mt-0.5 text-red-600" />
          <span>{state.error}</span>
        </div>
      )}

      <button type="submit" className="btn-primary w-full text-lg" disabled={pending}>
        {pending ? "กำลังตรวจสอบ..." : "เข้าสู่ระบบ"}
      </button>
    </form>
  );
}
