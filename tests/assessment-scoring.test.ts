import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateAssessmentScore } from "../lib/assessmentScoring";

test("assessment score stays pending until every essay answer is graded", () => {
  const result = calculateAssessmentScore(
    [
      { id: "q1", tipe: "PILIHAN_GANDA", opsi: [{ id: "a", isBenar: true }, { id: "b", isBenar: false }] },
      { id: "q2", tipe: "ESSAY", opsi: [] },
    ],
    [
      { soalId: "q1", nilaiSoal: null, opsiDipilih: [{ opsiJawabanId: "a" }] },
      { soalId: "q2", nilaiSoal: null, opsiDipilih: [] },
    ],
  );
  assert.equal(result.score, null);
  assert.equal(result.essaysComplete, false);
  assert.equal(result.objectiveCorrect, 1);
});

test("assessment score averages objective and graded essay question points", () => {
  const result = calculateAssessmentScore(
    [
      { id: "q1", tipe: "PILIHAN_GANDA", opsi: [{ id: "a", isBenar: true }, { id: "b", isBenar: false }] },
      { id: "q2", tipe: "CHECKBOX", opsi: [{ id: "c", isBenar: true }, { id: "d", isBenar: true }, { id: "e", isBenar: false }] },
      { id: "q3", tipe: "ESSAY", opsi: [] },
    ],
    [
      { soalId: "q1", nilaiSoal: null, opsiDipilih: [{ opsiJawabanId: "a" }] },
      { soalId: "q2", nilaiSoal: null, opsiDipilih: [{ opsiJawabanId: "c" }] },
      { soalId: "q3", nilaiSoal: 80, opsiDipilih: [] },
    ],
  );
  assert.equal(result.score, 60);
  assert.equal(result.objectiveCorrect, 1);
  assert.equal(result.essaysComplete, true);
});
