/** สร้าง payload พร้อมเพย์ (EMVCo) แบบล็อกจำนวนเงิน */
function f(id: string, value: string) {
  return id + value.length.toString().padStart(2, "0") + value;
}

function crc16(data: string) {
  let crc = 0xffff;
  for (let i = 0; i < data.length; i++) {
    crc ^= data.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** target = เบอร์โทร 10 หลัก / เลขบัตรประชาชน 13 หลัก / เลขนิติบุคคล */
export function promptPayPayload(target: string, amount: number) {
  const t = target.replace(/\D/g, "");
  let acc: string;
  if (t.length === 10) acc = f("01", "0066" + t.slice(1));
  else if (t.length === 13 || t.length === 15) acc = f("02", t);
  else acc = f("01", t);

  const payload =
    f("00", "01") +
    f("01", amount > 0 ? "12" : "11") +
    f("29", f("00", "A000000677010111") + acc) +
    f("53", "764") +
    (amount > 0 ? f("54", amount.toFixed(2)) : "") +
    f("58", "TH") +
    "6304";
  return payload + crc16(payload);
}
