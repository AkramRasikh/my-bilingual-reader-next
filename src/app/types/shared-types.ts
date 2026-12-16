import { Card, State } from 'ts-fsrs';
import { Vocab } from './content-types';

export interface ReviewDataTypes extends Card {
  ease?: number;
  interval?: number;
  state: State;
}

export interface OverlappingSnippetData {
  id: string;
  start: number;
  end: number;
  percentageOverlap: number;
  targetLang: string;
  startPoint: number;
  overlappedSeconds?: number[];
  sentenceSeconds?: number[];
  vocab: Vocab[];
  /**
   * Lines with word timings only: the characters of the words wholly inside
   * the window (null when no whole word is inside). Replaces the
   * percentage-based guess of the focus.
   */
  exactFocus?: { startIndex: number; endIndex: number } | null;
}
