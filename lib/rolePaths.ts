const roleHomePaths: Record<string, string> = {
  admin: "/admin/dashboard",
  super_admin: "/super-admin/dashboard",
  kepsek: "/kepsek/dashboard",
  kurikulum: "/kurikulum/dashboard",
  guru: "/guru/dashboard",
  siswa: "/siswa/dashboard",
};

export function homePathForRole(role: unknown) {
  return typeof role === "string" ? roleHomePaths[role.toLowerCase()] || "/login" : "/login";
}
