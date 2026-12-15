export type ClassReferenceInput = {
  jenjang: string;
  jurusanId: string | null;
  tingkat: number;
  rombel: string;
};

export const SCHOOL_LEVELS = ["SMP", "SMA", "SMK"] as const;

export function normalizeSchoolLevel(value: string) {
  const normalized = value.trim().toLocaleUpperCase("id-ID");
  return SCHOOL_LEVELS.includes(normalized as (typeof SCHOOL_LEVELS)[number]) ? normalized : null;
}

export function isValidClassGrade(jenjang: string, tingkat: number) {
  const level = normalizeSchoolLevel(jenjang);
  if (!level) return false;
  return level === "SMP" ? tingkat >= 7 && tingkat <= 9 : tingkat >= 10 && tingkat <= 12;
}

export function buildClassReferenceLabel(input: ClassReferenceInput, jurusanName: string | null) {
  const level = normalizeSchoolLevel(input.jenjang) || input.jenjang.trim();
  return [level, `Kelas ${input.tingkat}`, jurusanName, `Rombel ${input.rombel.trim()}`]
    .filter(Boolean)
    .join(" · ");
}
