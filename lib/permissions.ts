const adminManagedRoles = new Set(["SISWA", "GURU"]);

export function canManageAccountRole(actorRole: string, targetRole: string) {
  const actor = actorRole.toUpperCase();
  const target = targetRole.toUpperCase();
  return actor === "SUPER_ADMIN" || (actor === "ADMIN" && adminManagedRoles.has(target));
}

export function canManageSchoolStructure(actorRole: string) {
  return actorRole === "admin" || actorRole === "super_admin";
}

export function canManageLearningContent(actorRole: string) {
  return actorRole === "admin" || actorRole === "super_admin" || actorRole === "guru";
}
