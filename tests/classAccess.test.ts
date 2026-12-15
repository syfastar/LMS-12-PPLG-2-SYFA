import assert from "node:assert/strict";
import test from "node:test";
import { buildClassAccessWhere } from "../lib/classAccess";

test("teachers can open only classes assigned to them", () => {
  assert.deepEqual(buildClassAccessWhere({
    classId: "class-1",
    userId: "teacher-1",
    role: "guru",
  }), {
    id: "class-1",
    guruMapel: { some: { guruId: "teacher-1" } },
  });
});

test("students can open a class by membership or their assigned rombel", () => {
  assert.deepEqual(buildClassAccessWhere({
    classId: "class-1",
    userId: "student-1",
    role: "siswa",
    studentReferenceId: "rombel-1",
  }), {
    id: "class-1",
    OR: [
      { siswa: { some: { siswaId: "student-1" } } },
      { kelasReferensiId: "rombel-1" },
    ],
  });
  assert.deepEqual(buildClassAccessWhere({
    classId: "class-1",
    userId: "student-1",
    role: "siswa",
  }), {
    id: "class-1",
    OR: [{ siswa: { some: { siswaId: "student-1" } } }],
  });
});

test("administrative staff can view the requested class without exposing other records", () => {
  for (const role of ["admin", "super_admin", "kepsek", "kurikulum"] as const) {
    assert.deepEqual(buildClassAccessWhere({ classId: "class-1", userId: "staff-1", role }), { id: "class-1" });
  }
});
