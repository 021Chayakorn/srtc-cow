"use client";

import Link from "next/link";
import { useActionState } from "react";
import { staffLoginAction } from "../actions";
import { IconAlert } from "@/components/icons";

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
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">
          <IconAlert size={18} className="mt-0.5 text-red-600" />
          <span>{state.error}</span>
        </div>
      )}
      <button className="btn-primary w-full" disabled={pending}>
        {pending ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
      </button>
      <div className="pt-1 text-center">
        <Link href="/" className="text-sm  font-medium text-slate-500 underline underline-offset-4 hover:text-blue-700">
          กลับหน้านักเรียน / ผู้ปกครอง
        </Link>
      </div>
    </form>
  );
}
