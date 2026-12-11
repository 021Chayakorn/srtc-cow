import { slipQueue } from "@/lib/staff-data";
import { SlipQueue } from "@/components/slip-queue";

export default async function AdminSlips({ searchParams }: PageProps<"/admin/slips">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" && sp.q.trim() ? sp.q.trim() : null;
  const page = Number(sp.page) || 1;
  const data = await slipQueue({ q, page });
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-blue-950">
        ตรวจสลิปโอนเงิน{" "}
        <span className="tnum ml-1 inline-flex items-center rounded-full bg-blue-100 px-3 py-0.5 text-lg font-bold text-blue-900">
          {data.total}
        </span>
      </h1>
      <SlipQueue data={data} q={q} basePath="/admin/slips" qKey="q" pageKey="page" />
    </div>
  );
}
