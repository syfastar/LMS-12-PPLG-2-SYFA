export type TeacherAssignmentInput = { kelasId: string; mapelId: string };

export function parseTeacherAssignments(value: unknown, required = false) {
  if (value === undefined) {
    return required
      ? { assignments: null, error: "Pilih minimal satu kelas/rombel dan mata pelajaran untuk Guru." }
      : { assignments: null, error: null };
  }
  if (!Array.isArray(value) || value.length > 50) {
    return { assignments: null, error: "Penugasan Guru harus berupa maksimal 50 pasangan kelas dan mata pelajaran." };
  }

  const assignments: TeacherAssignmentInput[] = [];
  const keys = new Set<string>();
  for (const raw of value) {
    if (!raw || typeof raw !== "object") {
      return { assignments: null, error: "Data penugasan Guru tidak valid." };
    }
    const item = raw as Record<string, unknown>;
    const kelasId = typeof item.kelasId === "string" ? item.kelasId.trim() : "";
    const mapelId = typeof item.mapelId === "string" ? item.mapelId.trim() : "";
    if (!kelasId || kelasId.length > 191 || !mapelId || mapelId.length > 191) {
      return { assignments: null, error: "Setiap penugasan harus memiliki kelas dan mata pelajaran." };
    }
    const key = `${kelasId}\u0000${mapelId}`;
    if (keys.has(key)) return { assignments: null, error: "Pasangan kelas dan mata pelajaran tidak boleh duplikat." };
    keys.add(key);
    assignments.push({ kelasId, mapelId });
  }
  if (required && assignments.length === 0) {
    return { assignments: null, error: "Pilih minimal satu kelas/rombel dan mata pelajaran untuk Guru." };
  }
  return { assignments, error: null };
}
