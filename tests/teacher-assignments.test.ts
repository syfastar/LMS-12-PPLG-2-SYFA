import { test } from "node:test";
import assert from "node:assert/strict";
import { parseTeacherAssignments } from "../lib/teacherAssignments";

test("teacher registration accepts multiple distinct class and subject assignments", () => {
  const parsed = parseTeacherAssignments([
    { kelasId: "kelas-1", mapelId: "mapel-1" },
    { kelasId: "kelas-2", mapelId: "mapel-1" },
  ], true);
  assert.equal(parsed.error, null);
  assert.deepEqual(parsed.assignments, [
    { kelasId: "kelas-1", mapelId: "mapel-1" },
    { kelasId: "kelas-2", mapelId: "mapel-1" },
  ]);
});

test("teacher registration requires at least one valid assignment and rejects duplicates", () => {
  assert.ok(parseTeacherAssignments(undefined, true).error);
  assert.ok(parseTeacherAssignments([{ kelasId: "kelas-1", mapelId: "mapel-1" }], true).assignments);
  assert.ok(parseTeacherAssignments([
    { kelasId: "kelas-1", mapelId: "mapel-1" },
    { kelasId: "kelas-1", mapelId: "mapel-1" },
  ], true).error);
});
