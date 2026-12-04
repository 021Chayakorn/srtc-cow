import { redirect } from "next/navigation";
import { getStaff } from "@/lib/auth";
import StaffLoginForm from "./form";

export default async function StaffLoginPage() {
  if (await getStaff()) redirect("/staff");
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5">
      <h1 className="mb-6 text-center text-2xl font-bold text-blue-900">
        เข้าสู่ระบบสำหรับครูและเจ้าหน้าที่
      </h1>
      <div className="card">
        <StaffLoginForm />
      </div>
    </div>
  );
}
