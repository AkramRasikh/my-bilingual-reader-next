import type { CSSProperties } from 'react';
import { createHiddenLevelsStore } from '../word-levels/hidden-levels-store';

export const HSK_LEVEL_OPTIONS = [
  { level: 1, label: '1' },
  { level: 2, label: '2' },
  { level: 3, label: '3' },
  { level: 4, label: '4' },
  { level: 5, label: '5' },
  { level: 6, label: '6' },
  { level: 7, label: '7–9' },
];

export const HIDDEN_HSK_LEVELS_KEY = 'hidden-hsk-levels';

export const {
  useHiddenLevels: useHiddenHskLevels,
  setLevelHidden: setHskLevelHidden,
} = createHiddenLevelsStore(HIDDEN_HSK_LEVELS_KEY, [1, 2, 3]);

export function isHskLevelHidden(
  hiddenLevels: number[],
  hskLevel: number | null | undefined,
) {
  return hskLevel != null && hiddenLevels.includes(hskLevel);
}

/**
 * Chinese whose definition is hidden: normal text colour with a thin, faded
 * underline in the word's colour. Saved words keep their solid underline.
 */
export function hiddenDefinitionStyle(
  color: string,
  wordIsSaved = false,
): CSSProperties {
  return {
    color: 'inherit',
    textDecorationLine: 'underline',
    textDecorationColor: wordIsSaved ? color : `${color}80`,
    textDecorationThickness: wordIsSaved ? undefined : 'max(1px, 0.0625em)',
    textUnderlineOffset: wordIsSaved ? undefined : '0.1875em',
  };
}
