import { describe, it, expect } from "vitest";
import { promptPayPayload } from "./promptpay";

function verifyCrc16(fullPayload: string): boolean {
  const body = fullPayload.slice(0, -4);
  const actualCrc = fullPayload.slice(-4);
  let crc = 0xffff;
  for (let i = 0; i < body.length; i++) {
    crc ^= body.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  const expected = crc.toString(16).toUpperCase().padStart(4, "0");
  return actualCrc === expected;
}

describe("promptPayPayload", () => {
  it("generates a dynamic EMVCo payload for a 10-digit mobile number with amount", () => {
    const payload = promptPayPayload("0812345678", 150.5);

    expect(payload.startsWith("000201010212")).toBe(true);
    expect(payload).toContain("29370016A00000067701011101130066812345678");
    expect(payload).toContain("5303764");
    expect(payload).toContain("5406150.50");
    expect(payload).toContain("5802TH6304");
    expect(verifyCrc16(payload)).toBe(true);
  });

  it("strips non-digit characters from formatted phone numbers", () => {
    const formatted = promptPayPayload("081-234-5678", 100);
    const plain = promptPayPayload("0812345678", 100);

    expect(formatted).toBe(plain);
    expect(verifyCrc16(formatted)).toBe(true);
  });

  it("generates a static QR payload (tag 01 = 11, no tag 54) when amount is 0", () => {
    const payload = promptPayPayload("0812345678", 0);

    expect(payload.startsWith("000201010211")).toBe(true);
    expect(payload).not.toContain("530376454");
    expect(payload).toContain("53037645802TH6304");
    expect(verifyCrc16(payload)).toBe(true);
  });

  it("encodes 13-digit national ID under subtag 02", () => {
    const payload = promptPayPayload("1-2345-67890-12-3", 250);

    expect(payload).toContain("02131234567890123");
    expect(payload).toContain("5406250.00");
    expect(verifyCrc16(payload)).toBe(true);
  });

  it("encodes 15-digit tax/e-wallet ID under subtag 02", () => {
    const payload = promptPayPayload("123456789012345", 99.99);

    expect(payload).toContain("0215123456789012345");
    expect(payload).toContain("540599.99");
    expect(verifyCrc16(payload)).toBe(true);
  });

  it("falls back to subtag 01 for other digit lengths", () => {
    const payload = promptPayPayload("123456", 50);

    expect(payload).toContain("0106123456");
    expect(verifyCrc16(payload)).toBe(true);
  });
});
