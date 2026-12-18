import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { redirect } from "next/navigation";
import { getApplicant } from "@/lib/auth";
import { BrandMark } from "@/components/ui";
import LoginForm from "./login-form";
import { one } from "@/lib/db";

export default async function Home() {
  const me = await getApplicant();
  if (me) redirect("/shop");

  const ns = await one<{ value: { enabled?: boolean } }>(
    `SELECT value FROM app_setting WHERE key = 'name_search'`,
  );
  const nameSearchEnabled = ns?.value?.enabled === true;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-6rem)] max-w-md flex-col justify-center px-4 py-8 sm:px-6">
      <div className="fixed top-3 right-3 z-30">
        <ThemeToggle />
      </div>
      <div className="mb-6 text-center">
        <div className="mb-3 flex justify-center">
          <BrandMark size="lg" />
        </div>
        <h1 className="text-2xl font-bold leading-snug  sm:text-2xl">
          ระบบสั่งจองเครื่องแบบ
          <br />
          และอุปกรณ์การเรียน
        </h1>
      </div>

      <div className="card p-3 sm:p-6">
        <LoginForm nameSearch={nameSearchEnabled} />
      </div>

      <p className="mt-4 text-center text-sm text-red-600 underline underline-offset-4">
        หากไม่พบรหัสผู้สมัคร กรุณาติดต่องานสหการ โรงอาหาร
      </p>

      <div className="mt-6 text-center">
        <Link
          href="/staff/login"
          className="text-sm text-black font-medium  underline underline-offset-4 hover:text-blue-700"
        >
          สำหรับครูและเจ้าหน้าที่
        </Link>
      </div>
    </div>
  );
}
