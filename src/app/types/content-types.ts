import { ReviewDataTypes } from './shared-types';
import { WordTypes } from './word-types';

export interface ContentTypes {
  id: string;
  content: ContentTranscriptTypes[];
  createdAt: Date;
  hasAudio: boolean;
  title: string;
  url: string;
  origin?: string;
  description?: string;
  isSinglePerson?: boolean;
  nextReview?: Date;
  reviewHistory?: Date[];
  snippets?: Snippet[];
}

export interface ContentTranscriptTypes {
  id: string;
  baseLang: string;
  targetLang: string;
  time: number;
  endTime?: number;
  meaning?: string;
  reviewData?: ReviewDataTypes;
  sentenceStructure?: string;
  transliteration?: string;
  vocab?: Vocab[];
  structures?: string[]; // matched breakdown rule keys, e.g. "constructions.subjunctive"
}

export interface TargetLangFormattedChunk {
  text: string;
  savedWords: string[];
}

export interface FormattedTranscriptTypes extends ContentTranscriptTypes {
  isDue: boolean;
  targetLangformatted: TargetLangFormattedChunk[];
  wordsFromSentence?: WordTypes[];
  helperReviewSentence: boolean;
}

export interface SentenceMapItemTypes extends FormattedTranscriptTypes {
  index: number;
  prevSentence: number | null;
  thisSentence: number;
  isUpForReview: boolean;
  nextSentence: number | null;
}

export interface Vocab {
  transliteration?: string;
  time?: number;
  endTime?: number;
  startEstimated?: boolean;
  endEstimated?: boolean;
  meaning: string;
  surfaceForm: string;
  /** Chinese only: 1–6, 7 for 7–9, null when not in the HSK list. */
  hskLevel?: number | null;
  /** Japanese only: 5–1, 0 for grammar, null when unlisted. Never saved. */
  jlptLevel?: number | null;
  /** French only: frequency rank, 1 = most common, null when it always shows. Never saved. */
  commonRank?: number | null;
  /** Japanese only: generated reading, used when transliteration is missing. Never saved. */
  romaji?: string;
}

export interface Snippet {
  id: string;
  baseLang: string;
  targetLang: string;
  time: number;
  reviewData?: ReviewDataTypes;
  focusedText?: string;
  isContracted?: boolean;
  isPreSnippet?: boolean;
  suggestedFocusText?: string;
  vocab?: Vocab[];
  /** Custom sentence snippets only: absolute media seconds. */
  start?: number;
  end?: number;
  /** 'sentence' marks a custom clip made while reviewing a sentence. */
  origin?: 'sentence';
  /** The sentence that was playing when the clip was created. Never changes. */
  sentenceId?: string;
}
