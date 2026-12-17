export type LoginGroup = "admin" | "guru" | "siswa";

const adminRolesByUsername = {
  admin: "ADMIN",
  superadmin: "SUPER_ADMIN",
  kepsek: "KEPSEK",
  kurikulum: "KURIKULUM",
} as const;

export function adminRoleForUsername(username: string) {
  return adminRolesByUsername[username.trim().toLowerCase() as keyof typeof adminRolesByUsername] || null;
}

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
