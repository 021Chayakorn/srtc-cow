import Link from "next/link";
import { redirect } from "next/navigation";
import { getApplicant } from "@/lib/auth";
import { activeYear } from "@/lib/orders";
import LoginForm from "./login-form";

export default async function Home() {
  const me = await getApplicant();
  if (me) redirect("/shop");
  const year = await activeYear();

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-5 py-8">
      <div className="mb-7 text-center">
        <h1 className="text-3xl font-bold leading-snug text-blue-900">
          ระบบสั่งจองเครื่องแบบ<br />และอุปกรณ์การเรียน
        </h1>
        <p className="mt-2 text-lg text-slate-600">
          กิจกรรมส่งเสริมสหการ วิทยาลัยเทคนิคสุราษฎร์ธานี
        </p>
        {year && <p className="text-lg font-semibold text-slate-700">{year.label}</p>}
      </div>

      <div className="card">
        <LoginForm />
      </div>

      <div className="mt-6 rounded-xl bg-amber-50 p-5 text-lg text-amber-900">
        <p className="font-bold">ต้องใช้อะไรบ้าง?</p>
        <p>ใช้ <b>รหัสผู้สมัคร 11 หลัก</b> ที่ได้รับตอนสมัครเรียน เท่านั้น</p>
        <p className="mt-2">หากกรอกแล้วไม่พบชื่อ กรุณาติดต่องานสหการ ที่โรงอาหาร</p>
      </div>

      <Link href="/staff/login" className="mt-8 text-center text-base text-slate-500 underline">
        สำหรับครูและเจ้าหน้าที่
      </Link>
    </div>
  );
}
