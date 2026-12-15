import assert from "node:assert/strict";
import test from "node:test";
import {
  buildClassReferenceLabel,
  isValidClassGrade,
  normalizeSchoolLevel,
} from "../lib/schoolStructureShared";
import { buildClassReferenceUniqueKey } from "../lib/schoolStructure";

test("validates school grades for each supported level", () => {
  assert.equal(isValidClassGrade("SMP", 7), true);
  assert.equal(isValidClassGrade("smp", 9), true);
  assert.equal(isValidClassGrade("SMP", 10), false);
  assert.equal(isValidClassGrade("SMA", 9), false);
  assert.equal(isValidClassGrade("SMK", 12), true);
  assert.equal(isValidClassGrade("SD", 6), false);
});

test("normalizes school level and creates complete class labels", () => {
  assert.equal(normalizeSchoolLevel(" smk "), "SMK");
  assert.equal(normalizeSchoolLevel("SMA/SMK"), null);
  assert.equal(
    buildClassReferenceLabel({ jenjang: "smk", jurusanId: "major-1", tingkat: 10, rombel: " 2 " }, "PPLG"),
    "SMK · Kelas 10 · PPLG · Rombel 2",
  );
});

test("class reference keys are stable across case and whitespace", () => {
  const first = buildClassReferenceUniqueKey({
    jenjang: "SMK",
    jurusanId: "major-1",
    tingkat: 10,
    rombel: "A",
  });
  const equivalent = buildClassReferenceUniqueKey({
    jenjang: " smk ",
    jurusanId: "MAJOR-1",
    tingkat: 10,
    rombel: " a ",
  });
  const differentMajor = buildClassReferenceUniqueKey({
    jenjang: "SMK",
    jurusanId: "major-2",
    tingkat: 10,
    rombel: "A",
  });

  assert.equal(first, equivalent);
  assert.notEqual(first, differentMajor);
});
