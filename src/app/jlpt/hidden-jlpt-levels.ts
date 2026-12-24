import { createHiddenLevelsStore } from '../word-levels/hidden-levels-store';
import { JLPT_GRAMMAR } from './jlpt-grammar';

export const JLPT_LEVEL_OPTIONS = [
  { level: JLPT_GRAMMAR, label: '文法', name: 'grammar' },
  { level: 5, label: 'N5' },
  { level: 4, label: 'N4' },
  { level: 3, label: 'N3' },
  { level: 2, label: 'N2' },
  { level: 1, label: 'N1' },
];

export const HIDDEN_JLPT_LEVELS_KEY = 'hidden-jlpt-levels';

export const {
  useHiddenLevels: useHiddenJlptLevels,
  setLevelHidden: setJlptLevelHidden,
} = createHiddenLevelsStore(HIDDEN_JLPT_LEVELS_KEY, [JLPT_GRAMMAR, 4, 5]);
