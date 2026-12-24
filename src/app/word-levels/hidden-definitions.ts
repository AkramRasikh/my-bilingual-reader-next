import { isHskLevelHidden, useHiddenHskLevels } from '../hsk/hidden-hsk-levels';
import { useHiddenFrenchCommonWords } from '../french/hidden-french-common-words';
import { useHiddenJlptLevels } from '../jlpt/hidden-jlpt-levels';
import { isSameAsEnglish } from './same-as-english';

export type WordLevels = {
  surfaceForm?: string;
  meaning?: string;
  /** Clicked open, so always shown. */
  revealed?: boolean;
  /** Chinese only. */
  hskLevel?: number | null;
  /** Japanese only. */
  jlptLevel?: number | null;
  /** French only. */
  commonRank?: number | null;
};

/**
 * Whether a word's definition is hidden: by the toggles of its language, or in any
 * language because the word already reads the same in English.
 */
export function useIsDefinitionHidden() {
  const hiddenHskLevels = useHiddenHskLevels();
  const hiddenJlptLevels = useHiddenJlptLevels();
  const hiddenFrenchCommonWords = useHiddenFrenchCommonWords();
  return ({
    surfaceForm,
    meaning,
    revealed,
    hskLevel,
    jlptLevel,
    commonRank,
  }: WordLevels) =>
    (!revealed && isSameAsEnglish(surfaceForm, meaning)) ||
    isHskLevelHidden(hiddenHskLevels, hskLevel) ||
    (jlptLevel != null && hiddenJlptLevels.includes(jlptLevel)) ||
    (commonRank != null && commonRank <= hiddenFrenchCommonWords);
}
