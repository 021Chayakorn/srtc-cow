import { describe, it, expect, vi, beforeEach } from "vitest";
import { createHash } from "node:crypto";
import path from "node:path";

vi.mock("node:fs/promises", () => ({
  mkdir: vi.fn(),
  writeFile: vi.fn(),
  readFile: vi.fn(),
}));

vi.mock("./db", () => ({
  one: vi.fn(),
  query: vi.fn(),
}));

import { mkdir, writeFile, readFile } from "node:fs/promises";
import { one, query } from "./db";
import { UPLOAD_DIR, saveUpload, readUpload, duplicateSlip } from "./files";

const mockMkdir = vi.mocked(mkdir);
const mockWriteFile = vi.mocked(writeFile);
const mockReadFile = vi.mocked(readFile);
const mockOne = vi.mocked(one);
const mockQuery = vi.mocked(query);

describe("files", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("saveUpload", () => {
    it("rejects files larger than 8 MB", async () => {
      const bigFile = { size: 8 * 1024 * 1024 + 1, type: "image/jpeg", name: "big.jpg" } as File;

      await expect(saveUpload(bigFile)).rejects.toThrow("ไฟล์ใหญ่เกิน 8 MB กรุณาถ่ายใหม่หรือย่อรูป");
      expect(mockWriteFile).not.toHaveBeenCalled();
    });

    it("rejects disallowed MIME types", async () => {
      const txtFile = new File(["hello"], "notes.txt", { type: "text/plain" });

      await expect(saveUpload(txtFile)).rejects.toThrow("รองรับเฉพาะไฟล์รูปภาพ");
      expect(mockWriteFile).not.toHaveBeenCalled();
    });

    it("rejects spoofed MIME type whose magic bytes do not match", async () => {
      const fakePng = new File(["<script>alert(1)</script>"], "evil.png", { type: "image/png" });

      await expect(saveUpload(fakePng)).rejects.toThrow("ไม่ใช่รูปภาพจริง");
      expect(mockWriteFile).not.toHaveBeenCalled();
    });

    it("saves valid image to disk, hashes sha256, and inserts DB metadata", async () => {
      const content = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
      const longName = "a".repeat(250) + ".png";
      const file = new File([content], longName, { type: "image/png" });
      mockMkdir.mockResolvedValueOnce(undefined);
      mockWriteFile.mockResolvedValueOnce(undefined);
      mockOne.mockResolvedValueOnce({ id: "file-uuid-1" });

      const id = await saveUpload(file);

      expect(id).toBe("file-uuid-1");
      expect(mockMkdir).toHaveBeenCalledTimes(1);
      expect(mockWriteFile).toHaveBeenCalledTimes(1);

      const expectedSha = createHash("sha256").update(Buffer.from(content)).digest("hex");
      const [sql, params] = mockOne.mock.calls[0];
      expect(sql).toContain("INSERT INTO upload_file");
      expect(params?.[0]).toMatch(/^\d{4}-\d{2}-\d{2}\/[0-9a-f-]+\.png$/);
      expect(params?.[1]).toHaveLength(200);
      expect(params?.[2]).toBe("image/png");
      expect(params?.[3]).toBe(4);
      expect(params?.[4]).toBe(expectedSha);
    });

    it("rejects PDF slips (images only)", async () => {
      const file = new File(["%PDF-1.7"], "slip.pdf", { type: "application/pdf" });
      await expect(saveUpload(file)).rejects.toThrow("รองรับเฉพาะไฟล์รูปภาพ");
      expect(mockWriteFile).not.toHaveBeenCalled();
    });

    it("rejects a fake image whose bytes are not an image", async () => {
      const file = new File(["%PDF-1.7 not an image"], "slip.jpg", { type: "image/jpeg" });
      await expect(saveUpload(file)).rejects.toThrow("ไม่ใช่รูปภาพจริง");
    });

    it("uses .jpg extension for JPEG uploads", async () => {
      const file = new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], "slip.jpeg", { type: "image/jpeg" });
      mockMkdir.mockResolvedValueOnce(undefined);
      mockWriteFile.mockResolvedValueOnce(undefined);
      mockOne.mockResolvedValueOnce({ id: "file-uuid-2" });

      await expect(saveUpload(file)).resolves.toBe("file-uuid-2");
      const params = mockOne.mock.calls[0][1];
      expect(params?.[0]).toMatch(/\.jpg$/);
    });
  });

  describe("readUpload", () => {
    it("returns null when file id is not found in DB", async () => {
      mockOne.mockResolvedValueOnce(null);

      await expect(readUpload("missing-id")).resolves.toBeNull();
      expect(mockReadFile).not.toHaveBeenCalled();
    });

    it("reads file from UPLOAD_DIR and returns metadata with buffer", async () => {
      const buf = Buffer.from("image-bytes");
      mockOne.mockResolvedValueOnce({
        storage_key: "2026-12-08/abc.jpg",
        mime_type: "image/jpeg",
        original_name: "slip.jpg",
      });
      mockReadFile.mockResolvedValueOnce(buf);

      const res = await readUpload("file-uuid-1");

      expect(mockReadFile).toHaveBeenCalledWith(path.join(UPLOAD_DIR, "2026-12-08/abc.jpg"));
      expect(res).toEqual({
        storage_key: "2026-12-08/abc.jpg",
        mime_type: "image/jpeg",
        original_name: "slip.jpg",
        data: buf,
      });
    });
  });

  describe("duplicateSlip", () => {
    it("queries for other orders sharing the same slip sha256", async () => {
      mockQuery.mockResolvedValueOnce([{ order_no: "ORD-690001" }]);

      await expect(duplicateSlip("file-uuid-1", 42)).resolves.toEqual([{ order_no: "ORD-690001" }]);
      expect(mockQuery).toHaveBeenCalledWith(expect.stringContaining("g.sha256 = f.sha256"), [
        "file-uuid-1",
        42,
      ]);
    });
  });
});
