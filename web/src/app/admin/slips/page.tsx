import { slipQueue } from "@/lib/staff-data";
import { duplicateSlip } from "@/lib/files";
import { SlipCard } from "@/components/slip-card";
import { Alert } from "@/components/ui";

export default async function AdminSlips() {
  const slips = await slipQueue();
  const dups = await Promise.all(slips.map((s) => duplicateSlip(s.slip_file_id, s.order_id)));
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-blue-950">
          ตรวจสลิปโอนเงิน{" "}
          <span className="tnum ml-1 inline-flex items-center rounded-full bg-blue-100 px-3 py-0.5 text-lg font-bold text-blue-900">
            {slips.length}
          </span>
        </h1>
      </div>
      {slips.length === 0 ? (
        <Alert kind="ok">ไม่มีสลิปค้างตรวจในขณะนี้</Alert>
      ) : (
        <div className="space-y-4">
          {slips.map((s, i) => (
            <SlipCard key={s.payment_id} s={s} duplicates={dups[i].map((d) => d.order_no)} />
          ))}
        </div>
      )}
    </div>
  );
}
