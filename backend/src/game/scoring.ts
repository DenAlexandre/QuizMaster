/**
 * Fonctions pures de scoring — isolées pour être testables.
 */

export interface ScorableAnswer {
  id: string;
  isCorrect: boolean;
}

/**
 * Une réponse est correcte si l'ensemble sélectionné correspond
 * exactement à l'ensemble des bonnes réponses.
 * - SINGLE : une seule bonne réponse, une seule sélection attendue.
 * - MULTIPLE : toutes les bonnes réponses, et aucune mauvaise.
 */
export function isSelectionCorrect(
  answers: ScorableAnswer[],
  selectedIds: string[],
): boolean {
  const correct = new Set(
    answers.filter((a) => a.isCorrect).map((a) => a.id),
  );
  const selected = new Set(selectedIds);
  if (selected.size === 0) return false;
  if (selected.size !== correct.size) return false;
  for (const id of selected) {
    if (!correct.has(id)) return false;
  }
  return true;
}

/**
 * Points façon Kahoot : réponse rapide ≈ points pleins, réponse lente ≈ moitié.
 * Mauvaise réponse ou hors-délai = 0.
 */
export function computePoints(
  maxPoints: number,
  responseMs: number,
  limitMs: number,
  correct: boolean,
): number {
  if (!correct) return 0;
  if (responseMs >= limitMs) return Math.round(maxPoints * 0.5);
  const ratio = responseMs / limitMs; // 0 (instantané) .. 1 (limite)
  return Math.round(maxPoints * (1 - 0.5 * ratio));
}
