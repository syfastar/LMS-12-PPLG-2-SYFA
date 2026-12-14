export type LoginGroup = "admin" | "guru" | "siswa";

export function loginGroupForRole(role: unknown): LoginGroup | null {
  if (typeof role !== "string") return null;

  switch (role.toLowerCase()) {
    case "admin":
    case "super_admin":
    case "kepsek":
    case "kurikulum":
      return "admin";
    case "guru":
      return "guru";
    case "siswa":
      return "siswa";
    default:
      return null;
  }
}
