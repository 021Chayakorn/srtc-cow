"use client";

import Link from "next/link";
import { useActionState } from "react";
import { staffLoginAction } from "../actions";

export default function StaffLoginForm() {
  const [state, action, pending] = useActionState(staffLoginAction, null as { error?: string } | null);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="username">ชื่อผู้ใช้</label>
        <input id="username" name="username" className="input" autoComplete="username" required autoFocus />
      </div>
      <div>
        <label className="label" htmlFor="password">รหัสผ่าน</label>
        <input id="password" name="password" type="password" className="input" autoComplete="current-password" required />
      </div>
      {state?.error && (
        <p className="rounded-xl border-2 border-red-300 bg-red-50 p-3 text-lg text-red-800">{state.error}</p>
      )}
      <button className="btn-primary w-full" disabled={pending}>
        {pending ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
      </button>
      <Link href="/" className="block text-center text-base text-slate-500 underline">
        กลับหน้านักเรียน/ผู้ปกครอง
      </Link>
    </form>
  );
}
