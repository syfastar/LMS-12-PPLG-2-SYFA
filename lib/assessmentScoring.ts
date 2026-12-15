export type AssessmentScoringQuestion = {
  id: string;
  tipe: string;
  opsi: Array<{ id: string; isBenar: boolean }>;
};

export type AssessmentScoringAnswer = {
  soalId: string;
  nilaiSoal: number | null;
  opsiDipilih: Array<{ opsiJawabanId: string }>;
};

export function calculateAssessmentScore(
  questions: AssessmentScoringQuestion[],
  answers: AssessmentScoringAnswer[],
) {
  const answersByQuestion = new Map(answers.map((answer) => [answer.soalId, answer]));
  let totalPoints = 0;
  let objectiveCorrect = 0;
  let essaysComplete = true;

  for (const question of questions) {
    const answer = answersByQuestion.get(question.id);
    if (question.tipe === "ESSAY") {
      if (answer?.nilaiSoal == null) essaysComplete = false;
      else totalPoints += answer.nilaiSoal;
      continue;
    }

    const correctIds = question.opsi.filter(({ isBenar }) => isBenar).map(({ id }) => id);
    const selectedIds = answer?.opsiDipilih.map(({ opsiJawabanId }) => opsiJawabanId) || [];
    const correct = question.tipe === "CHECKBOX"
      ? correctIds.length > 0 &&
        correctIds.length === selectedIds.length &&
        correctIds.every((id) => selectedIds.includes(id))
      : selectedIds.length === 1 && selectedIds[0] === correctIds[0];
    if (correct) {
      objectiveCorrect += 1;
      totalPoints += 100;
    }
  }

  return {
    score: essaysComplete
      ? questions.length
        ? Math.round((totalPoints / questions.length) * 10) / 10
        : 0
      : null,
    objectiveCorrect,
    totalQuestions: questions.length,
    essaysComplete,
  };
}
