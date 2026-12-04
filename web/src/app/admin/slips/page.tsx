import { slipQueue } from "@/lib/staff-data";
import { duplicateSlip } from "@/lib/files";
import { SlipCard } from "@/components/slip-card";
import { Alert } from "@/components/ui";

export default async function AdminSlips() {
  const slips = await slipQueue();
  const dups = await Promise.all(slips.map((s) => duplicateSlip(s.slip_file_id, s.order_id)));
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-blue-900">ตรวจสลิป ({slips.length})</h1>
      {slips.length === 0 ? (
        <Alert kind="ok">ไม่มีสลิปค้างตรวจ</Alert>
      ) : (
        slips.map((s, i) => <SlipCard key={s.payment_id} s={s} duplicates={dups[i].map((d) => d.order_no)} />)
      )}
    </div>
  );
}
