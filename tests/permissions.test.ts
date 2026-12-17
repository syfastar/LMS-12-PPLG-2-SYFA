import { test } from "node:test";
import assert from "node:assert/strict";
import { canManageAccountRole, canManageLearningContent, canManageSchoolStructure } from "../lib/permissions";
import { homePathForRole } from "../lib/rolePaths";
import { adminRoleForUsername, loginGroupForRole } from "../lib/loginRoles";
import { isMissingTableError } from "../lib/db";
import { RESOURCES } from "../lib/resources";

test("Akun Guru legacy memakai NIP dan bukan username", () => {
  const guru = RESOURCES.guru;
  assert.ok(guru.fields.some((field) => field.key === "nip" && "required" in field && field.required));
  assert.equal(guru.fields.some((field) => field.key === "username"), false);
});

test("Admin tidak mendapat akses ke hasil asesmen legacy", () => {
  assert.equal(RESOURCES.hasil.roles.includes("admin"), false);
});

test("Super Admin hanya mengelola akun Siswa dan Guru", () => {
  assert.equal(canManageAccountRole("super_admin", "GURU"), true);
  assert.equal(canManageAccountRole("super_admin", "SISWA"), true);
  for (const role of ["ADMIN", "SUPER_ADMIN", "KEPSEK", "KURIKULUM"]) {
    assert.equal(canManageAccountRole("super_admin", role), false);
  }
});

test("Admin hanya dapat mengelola akun Siswa dan Guru", () => {
  assert.equal(canManageAccountRole("admin", "SISWA"), true);
  assert.equal(canManageAccountRole("admin", "GURU"), true);
  assert.equal(canManageAccountRole("admin", "SUPER_ADMIN"), false);
  assert.equal(canManageAccountRole("admin", "ADMIN"), false);
});

test("Kepsek dan Kurikulum tidak mendapat hak mutasi operasional", () => {
  for (const role of ["kepsek", "kurikulum", "guru", "siswa"]) {
    assert.equal(canManageSchoolStructure(role), false);
  }
  assert.equal(canManageSchoolStructure("admin"), true);
  assert.equal(canManageSchoolStructure("super_admin"), true);
});

test("Pengelolaan materi/tugas/asesmen hanya untuk Guru", () => {
  assert.equal(canManageLearningContent("admin"), false);
  assert.equal(canManageLearningContent("super_admin"), false);
  assert.equal(canManageLearningContent("guru"), true);
  assert.equal(canManageLearningContent("kepsek"), false);
  assert.equal(canManageLearningContent("kurikulum"), false);
  assert.equal(canManageLearningContent("siswa"), false);
});

test("Setiap role staff masuk ke portal masing-masing", () => {
  assert.equal(homePathForRole("ADMIN"), "/admin/dashboard");
  assert.equal(homePathForRole("SUPER_ADMIN"), "/super-admin/dashboard");
  assert.equal(homePathForRole("KEPSEK"), "/kepsek/dashboard");
  assert.equal(homePathForRole("KURIKULUM"), "/kurikulum/dashboard");
  assert.equal(homePathForRole("GURU"), "/guru/dashboard");
  assert.equal(homePathForRole("unknown"), "/login");
});

test("Pilihan Admin mencakup empat role administrasi", () => {
  for (const role of ["ADMIN", "SUPER_ADMIN", "KEPSEK", "KURIKULUM"]) {
    assert.equal(loginGroupForRole(role), "admin");
  }
  assert.equal(loginGroupForRole("GURU"), "guru");
  assert.equal(loginGroupForRole("SISWA"), "siswa");
  assert.equal(loginGroupForRole("unknown"), null);
});

test("Username staf administrasi dipetakan ke role privat yang sesuai", () => {
  assert.equal(adminRoleForUsername("admin"), "ADMIN");
  assert.equal(adminRoleForUsername("superadmin"), "SUPER_ADMIN");
  assert.equal(adminRoleForUsername("kepsek"), "KEPSEK");
  assert.equal(adminRoleForUsername("kurikulum"), "KURIKULUM");
  assert.equal(adminRoleForUsername(" admin "), "ADMIN");
  assert.equal(adminRoleForUsername("unknown"), null);
});

test("Login dapat membedakan tabel legacy yang tidak tersedia dari error database lain", () => {
  assert.equal(isMissingTableError({
    code: "ER_NO_SUCH_TABLE",
    sqlMessage: "Table 'lumina.staff' doesn't exist",
  }, "staff"), true);
  assert.equal(isMissingTableError({
    code: "ECONNREFUSED",
    sqlMessage: "Connection refused",
  }, "staff"), false);
  assert.equal(isMissingTableError({
    code: "ER_NO_SUCH_TABLE",
    sqlMessage: "Table 'lumina.other' doesn't exist",
  }, "staff"), false);
});
