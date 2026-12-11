import { describe, it, expect } from "vitest";
import { sanitizeDump } from "./sql-dump";

describe("sanitizeDump", () => {
  it("strips \\restrict lines and transaction_timeout, keeps COPY data with \\N", () => {
    const sql = [
      "\\restrict abc123",
      "SET statement_timeout = 0;",
      "SET transaction_timeout = 0;",
      "COPY srtc.t (a, b) FROM stdin;",
      "\\N\tx",
      "1\t\\N",
      "\\.",
      "SELECT 1;",
      "\\unrestrict abc123",
    ].join("\n");
    const r = sanitizeDump(sql);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.sql).not.toMatch(/restrict|transaction_timeout/);
      expect(r.sql).toContain("\\N\tx");
      expect(r.sql).toContain("SELECT 1;");
    }
  });

  it("rejects shell meta-commands outside COPY data", () => {
    const r = sanitizeDump("SELECT 1;\n\\! rm -rf /\n");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.line).toBe(2);
  });

  it("rejects an unterminated COPY block", () => {
    expect(sanitizeDump("COPY srtc.t (a) FROM stdin;\n1\n").ok).toBe(false);
  });
});
