import { describe, it, expect } from "vitest";
import { parseApplicants } from "./xlsx";

describe("parseApplicants", () => {
  it("reads applicant rows, round and year from the college sheet layout", () => {
    const r = parseApplicants([
      {
        name: "ปวช.",
        rows: [
          ["วิทยาลัยเทคนิคสุราษฎร์ธานี"],
          ["รอบโควตา ปีการศึกษา 2570"],
          ["หลักสูตรประกาศนียบัตรวิชาชีพ (ปวช.) สาขาวิชาช่างยนต์"],
          ["ลำดับ", "รหัสผู้สมัคร", "ชื่อ-นามสกุล", "หมายเหตุ"],
          ["1", "20101700005", "นายสมชาย   ใจดี", ""],
          ["2", "20101700006.0", "นางสาวสมหญิง รักเรียน", "สละสิทธิ์"],
          ["3", "ABC", "ไม่ใช่รหัส", ""],
          ["4", "20101700007", "", ""],
        ],
      },
    ]);
    expect(r.round).toBe("รอบโควตา");
    expect(r.yearBe).toBe(2570);
    expect(r.rows).toEqual([
      { code: "20101700005", name: "นายสมชาย ใจดี", note: null, sheet: "ปวช." },
      { code: "20101700006", name: "นางสาวสมหญิง รักเรียน", note: "สละสิทธิ์", sheet: "ปวช." },
    ]);
  });
});
