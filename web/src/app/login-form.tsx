"use client";

import { useActionState } from "react";
import { loginAction } from "./actions";

export default function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, null as { error?: string } | null);

  return (
    <form action={action} className="space-y-5">
      <div>
        <label htmlFor="code" className="label">
          รหัสผู้สมัคร (11 หลัก)
        </label>
        <input
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          placeholder="เช่น 20101700005"
          className="input text-center text-3xl tracking-widest"
          required
        />
      </div>

      <div>
        <label htmlFor="phone" className="label">
          เบอร์โทรติดต่อ <span className="font-normal text-slate-500">(ไม่บังคับ)</span>
        </label>
        <input
          id="phone"
          name="phone"
          inputMode="tel"
          placeholder="08X-XXX-XXXX"
          className="input text-center text-2xl"
        />
      </div>

      {state?.error && (
        <p className="rounded-xl border-2 border-red-300 bg-red-50 p-4 text-lg font-semibold text-red-800">
          {state.error}
        </p>
      )}

      <button type="submit" className="btn-primary w-full" disabled={pending}>
        {pending ? "กำลังตรวจสอบ..." : "เข้าสู่ระบบ"}
      </button>
    </form>
  );
}
