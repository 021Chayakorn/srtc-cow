import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 px-5 text-center">
      <h2 className="text-2xl font-bold text-slate-800">ไม่พบหน้านี้</h2>
      <Link href="/" className="btn-primary">กลับหน้าแรก</Link>
    </div>
  );
}
