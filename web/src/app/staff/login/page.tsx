import { redirect } from "next/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { getStaff } from "@/lib/auth";
import { BrandMark } from "@/components/ui";
import StaffLoginForm from "./form";

export default async function StaffLoginPage({ searchParams }: PageProps<"/staff/login">) {
  const expired = (await searchParams).expired === "1";
  if (await getStaff()) redirect("/staff");
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-6rem)] max-w-md flex-col justify-center px-4 py-8 sm:px-6">
      <div className="fixed top-3 right-3 z-30">
        <ThemeToggle />
      </div>
      <div className="mb-6 text-center">
        <div className="mb-3 flex justify-center">
          <BrandMark size="lg" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">
          สำหรับครูและเจ้าหน้าที่
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          วิทยาลัยเทคนิคสุราษฎร์ธานี
        </p>
      </div>

      <div className="card p-5 sm:p-6">
        {expired && (
          <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm font-semibold text-amber-900">
            หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่แล้วทำรายการอีกครั้ง
          </p>
        )}
        <StaffLoginForm />
      </div>
    </div>
  );
}
