/** ชื่อย่อระดับชั้นจากชื่อเต็ม */
export function levelShort(levelName: string | null | undefined) {
  if (!levelName) return "";
  return levelName.includes("ชั้นสูง") ? "ปวส." : levelName.includes("บัณฑิต") ? "ทล.บ." : "ปวช.";
}

/** แปลงรายการแผนก → ตัวเลือกของช่องค้นหา (จัดกลุ่มตามระดับชั้น) */
export function deptOptions(
  depts: { id: number; code: string; name_th: string; level_name: string }[],
  by: "id" | "code" = "id",
) {
  return depts.map((d) => ({
    value: by === "id" ? String(d.id) : d.code,
    label: `${levelShort(d.level_name)} ${d.name_th}`,
    group: d.level_name,
  }));
}
