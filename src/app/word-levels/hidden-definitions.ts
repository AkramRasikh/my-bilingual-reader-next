import { isHskLevelHidden, useHiddenHskLevels } from '../hsk/hidden-hsk-levels';
import { useHiddenJlptLevels } from '../jlpt/hidden-jlpt-levels';

export type WordLevels = {
  /** Chinese only. */
  hskLevel?: number | null;
  /** Japanese only. */
  jlptLevel?: number | null;
};

/** Whether a word's definition is hidden by the toggles of its language. */
export function useIsDefinitionHidden() {
  const hiddenHskLevels = useHiddenHskLevels();
  const hiddenJlptLevels = useHiddenJlptLevels();
  return ({ hskLevel, jlptLevel }: WordLevels) =>
    isHskLevelHidden(hiddenHskLevels, hskLevel) ||
    (jlptLevel != null && hiddenJlptLevels.includes(jlptLevel));
}
