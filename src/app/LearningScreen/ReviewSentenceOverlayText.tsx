'use client';

import type { MouseEvent } from 'react';
import CaptionDragHandle from './CaptionDragHandle';
import { isTrimmedLang, LanguageEnum } from '@/app/languages';
import { type HandleSaveWordCallTypes } from '@/app/Providers/FetchDataProvider';
import { Vocab } from '@/app/types/content-types';
import SentenceBreakdownHover from '@/components/custom/SentenceBreakdown/SentenceBreakdownHover';
import SentenceBreakdownTargetLangWord from '@/components/custom/SentenceBreakdown/SentenceBreakdownTargetLangWord';
import getColorByIndex from '@/utils/get-color-by-index';
import { hiddenDefinitionStyle } from '@/app/hsk/hidden-hsk-levels';
import { useIsDefinitionHidden } from '@/app/word-levels/hidden-definitions';
import { readingsByWord } from '@/app/word-levels/word-readings';
import { WordWithPinyin } from '@/app/hsk/word-pinyin';
import { useRevealedWords } from './useRevealedWords';
import { PhraseBreakdownPiece } from './find-breakdown-pieces-for-phrase';
import {
  PLAYBACK_CAPTION_PLATE_CLASS,
  PLAYBACK_CAPTION_SECONDARY_TEXT_CLASS,
} from './playbackCaptionSurface';

export type BreakdownSavedWord = {
  surfaceForm?: string;
  baseForm?: string;
};

export type BreakdownPiece = PhraseBreakdownPiece & {
  meaning?: string;
  hskLevel?: number | null;
  jlptLevel?: number | null;
  commonRank?: number | null;
  transliteration?: string;
  romaji?: string;
  /** Its hidden definition was clicked open. */
  revealed?: boolean;
};

export function breakdownPieceSaveHandler({
  onSaveWord,
  sentenceId,
  contextSentence,
  originalContext,
  time,
}: {
  onSaveWord?: (params: HandleSaveWordCallTypes) => void;
  sentenceId?: string;
  contextSentence: string;
  originalContext?: string;
  time?: number;
}) {
  if (!onSaveWord || !sentenceId) return undefined;
  return (isGoogle: boolean, surfaceForm: string, meaning: string) => {
    onSaveWord({
      highlightedWord: surfaceForm,
      highlightedWordSentenceId: sentenceId,
      contextSentence,
      meaning,
      isGoogle,
      originalContext,
      time,
    });
  };
}

function wordIsSaved(
  surfaceForm: string,
  wordsState: BreakdownSavedWord[] | undefined,
) {
  return Boolean(
    wordsState?.some(
      (item) =>
        item.surfaceForm === surfaceForm || item.baseForm === surfaceForm,
    ),
  );
}

type SavePiece = (
  isGoogle: boolean,
  surfaceForm: string,
  meaning: string,
) => void;

/** One Chinese (or other) word of a breakdown: colour, highlight and saving. */
export function BreakdownWord({
  piece,
  active,
  definitionHidden,
  addSpace = false,
  wordsState,
  onSavePiece,
  sentenceId,
  onToggleRevealed,
}: {
  piece: BreakdownPiece;
  /** Karaoke: this word is being spoken. */
  active: boolean;
  definitionHidden: boolean;
  addSpace?: boolean;
  wordsState?: BreakdownSavedWord[];
  onSavePiece?: SavePiece;
  sentenceId?: string;
  onToggleRevealed?: (index: number) => void;
}) {
  const color = getColorByIndex(piece.index);
  const canToggle =
    Boolean(onToggleRevealed && piece.meaning) &&
    (definitionHidden || Boolean(piece.revealed));
  const handleClick = canToggle
    ? (event: MouseEvent<HTMLElement>) => {
        // Clicks on the save buttons bubble here through their portal.
        if (!event.currentTarget.contains(event.target as Node)) return;
        onToggleRevealed?.(piece.index);
      }
    : undefined;
  const clickClass = canToggle ? 'pointer-events-auto cursor-pointer ' : '';
  const activeClass = active ? 'rounded-sm bg-sky-400/45' : undefined;
  const space = addSpace ? '\u00A0' : '';

  if (!onSavePiece) {
    return (
      <span
        style={definitionHidden ? hiddenDefinitionStyle(color) : { color }}
        className={`${clickClass}${activeClass ?? ''}`}
        onClick={handleClick}
        data-active={active ? 'on' : undefined}
      >
        {piece.surfaceForm}
        {space}
      </span>
    );
  }

  return (
    <span
      className={`pointer-events-auto ${clickClass}${activeClass ?? ''}`}
      onClick={handleClick}
      data-active={active ? 'on' : undefined}
    >
      {wordIsSaved(piece.surfaceForm, wordsState) ? (
        <SentenceBreakdownTargetLangWord
          color={color}
          wordIsSaved
          surfaceForm={piece.surfaceForm}
          definitionHidden={definitionHidden}
        />
      ) : (
        <SentenceBreakdownHover
          handleSaveFunc={onSavePiece}
          surfaceForm={piece.surfaceForm}
          meaning={piece.meaning ?? ''}
          color={color}
          wordIsSaved={false}
          sentenceId={sentenceId ?? ''}
          definitionHidden={definitionHidden}
          closeOnClick={canToggle}
        />
      )}
      {space}
    </span>
  );
}

export function ColoredPhraseBreakdown({
  pieces,
  languageSelectedState,
  testId,
  withTopMargin = false,
  chip = false,
  wordsState,
  onSavePiece,
  sentenceId,
  activeIndex = -1,
  onToggleRevealed,
}: {
  pieces: BreakdownPiece[];
  languageSelectedState: string;
  testId: string;
  withTopMargin?: boolean;
  chip?: boolean;
  wordsState?: BreakdownSavedWord[];
  onSavePiece?: SavePiece;
  sentenceId?: string;
  /** Karaoke: the vocab index being spoken; its Chinese is tinted. */
  activeIndex?: number;
  onToggleRevealed?: (index: number) => void;
}) {
  const isDefinitionHidden = useIsDefinitionHidden();
  const addSpace = !isTrimmedLang(languageSelectedState as LanguageEnum);
  const readings = readingsByWord(pieces, languageSelectedState).map(
    (reading, index) => (isDefinitionHidden(pieces[index]) ? '' : reading),
  );

  return (
    <span
      data-testid={testId}
      className={
        chip
          ? `mx-auto flex w-fit max-w-full flex-wrap justify-center px-1.5 py-0.5 text-[1em] leading-tight ${PLAYBACK_CAPTION_PLATE_CLASS} ${withTopMargin ? 'mt-0.5' : ''}`
          : `flex flex-wrap justify-center text-[1em] ${withTopMargin ? 'mt-0.5' : ''}`
      }
    >
      {pieces.map((piece, position) => {
        return (
          <WordWithPinyin
            key={`${piece.surfaceForm}-${piece.index}`}
            reading={readings[position]}
            color={getColorByIndex(piece.index)}
          >
            <BreakdownWord
              piece={piece}
              active={piece.index === activeIndex}
              definitionHidden={isDefinitionHidden(piece)}
              addSpace={addSpace}
              wordsState={wordsState}
              onSavePiece={onSavePiece}
              sentenceId={sentenceId}
              onToggleRevealed={onToggleRevealed}
            />
          </WordWithPinyin>
        );
      })}
    </span>
  );
}

type ReviewSentenceOverlayTextProps = {
  targetLang: string;
  baseLang: string;
  meaning?: string;
  showEnglish: boolean;
  vocab?: Vocab[];
  sentenceStructure?: string;
  languageSelectedState: string;
  showBreakdown?: boolean;
  sentenceId?: string;
  time?: number;
  originalContext?: string;
  wordsState?: BreakdownSavedWord[];
  onSaveWord?: (params: HandleSaveWordCallTypes) => void;
};

function reviewSentenceMeaning(meaning?: string) {
  const trimmedMeaning = meaning?.trim() ?? '';
  if (!trimmedMeaning || trimmedMeaning === 'n/a') return '';
  return trimmedMeaning;
}

function reviewSentenceEnglish(baseLang: string, meaning?: string) {
  return reviewSentenceMeaning(meaning) || baseLang;
}

const ReviewSentenceOverlayText = ({
  targetLang,
  baseLang,
  meaning,
  showEnglish,
  vocab,
  sentenceStructure,
  languageSelectedState,
  showBreakdown = false,
  sentenceId,
  time,
  originalContext,
  wordsState,
  onSaveWord,
}: ReviewSentenceOverlayTextProps) => {
  const isDefinitionHidden = useIsDefinitionHidden();
  const english = reviewSentenceEnglish(baseLang, meaning);
  const openedBreakdownMeaning = showBreakdown
    ? reviewSentenceMeaning(meaning)
    : '';
  const referenceLine = showEnglish ? english : openedBreakdownMeaning;
  const hasBreakdown = Boolean(sentenceStructure);
  const pieces: BreakdownPiece[] = hasBreakdown
    ? (vocab ?? []).flatMap((item, index) => {
        const surfaceForm = item.surfaceForm?.trim();
        if (!surfaceForm) return [];
        const pieceMeaning = item.meaning?.trim() ?? '';
        return [
          {
            surfaceForm,
            index,
            hskLevel: item.hskLevel,
            jlptLevel: item.jlptLevel,
            commonRank: item.commonRank,
            transliteration: item.transliteration,
            romaji: item.romaji,
            meaning:
              pieceMeaning && pieceMeaning.toLowerCase() !== 'n/a'
                ? pieceMeaning
                : '',
          },
        ];
      })
    : [];
  const { pieces: visiblePieces, toggleRevealed } = useRevealedWords(
    sentenceId ?? targetLang,
    showBreakdown ? pieces : [],
  );
  const wordMeanings = visiblePieces.filter(
    (piece) => piece.meaning && !isDefinitionHidden(piece),
  );
  const onSavePiece = breakdownPieceSaveHandler({
    onSaveWord,
    sentenceId,
    contextSentence: targetLang,
    originalContext,
    time,
  });

  return (
    <>
      <CaptionDragHandle
        hasBreakdown={hasBreakdown}
        markTestId='learning-screen-review-sentence-breakdown-mark'
      />
      {visiblePieces.length > 0 ? (
        <ColoredPhraseBreakdown
          pieces={visiblePieces}
          languageSelectedState={languageSelectedState}
          testId='learning-screen-review-sentence-target-lang'
          wordsState={wordsState}
          onSavePiece={onSavePiece}
          sentenceId={sentenceId}
          onToggleRevealed={toggleRevealed}
        />
      ) : (
        <span
          data-testid='learning-screen-review-sentence-target-lang'
          className='text-[1em] text-white'
        >
          {targetLang}
        </span>
      )}
      {wordMeanings.length > 0 ? (
        <span
          data-testid='learning-screen-review-sentence-word-meanings'
          className='mt-0.5 flex flex-wrap justify-center gap-x-[0.33em] text-[0.75em] leading-tight'
        >
          {wordMeanings.map((piece) => (
            <span
              key={`${piece.surfaceForm}-${piece.index}`}
              style={{ color: getColorByIndex(piece.index) }}
            >
              {piece.meaning}
            </span>
          ))}
        </span>
      ) : null}
      {referenceLine ? (
        <span
          data-testid='learning-screen-review-sentence-base-lang'
          className={`mt-0.5 block text-[0.75em] leading-tight ${PLAYBACK_CAPTION_SECONDARY_TEXT_CLASS}`}
        >
          {referenceLine}
        </span>
      ) : null}
    </>
  );
};

export default ReviewSentenceOverlayText;
