import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-4 py-10">
      <div className="card w-full space-y-4 text-center">
        <div className="tnum text-3xl font-bold text-slate-400">404</div>
        <h2 className="text-xl font-bold text-slate-900">ไม่พบหน้านี้</h2>
        <Link href="/" className="btn-primary w-full">กลับหน้าแรก</Link>
      </div>
    </div>
  );
}
