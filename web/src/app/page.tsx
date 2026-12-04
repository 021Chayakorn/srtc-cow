import Link from "next/link";
import { redirect } from "next/navigation";
import { getApplicant } from "@/lib/auth";
import { BrandMark } from "@/components/ui";
import LoginForm from "./login-form";

export default async function Home() {
  const me = await getApplicant();
  if (me) redirect("/shop");

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-6rem)] max-w-md flex-col justify-center px-4 py-8 sm:px-6">
      <div className="mb-6 text-center">
        <div className="mb-3 flex justify-center">
          <BrandMark size="lg" />
        </div>
        <h1 className="text-2xl font-bold leading-snug text-slate-900 sm:text-3xl">
          ระบบสั่งจองเครื่องแบบ
          <br />
          และอุปกรณ์การเรียน
        </h1>
      </div>

      <div className="card p-5 sm:p-6">
        <LoginForm />
      </div>

      <p className="mt-4 text-center text-sm text-slate-500">
        หากไม่พบชื่อ กรุณาติดต่องานสหการ โรงอาหาร
      </p>

      <div className="mt-6 text-center">
        <Link
          href="/staff/login"
          className="text-sm font-medium text-slate-500 underline underline-offset-4 hover:text-blue-700"
        >
          สำหรับครูและเจ้าหน้าที่
        </Link>
      </div>
    </div>
  );
}
