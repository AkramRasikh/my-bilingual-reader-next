'use client';

import { chinese, isTrimmedLang, LanguageEnum } from '@/app/languages';
import { type HandleSaveWordCallTypes } from '@/app/Providers/FetchDataProvider';
import { Vocab } from '@/app/types/content-types';
import SentenceBreakdownHover from '@/components/custom/SentenceBreakdown/SentenceBreakdownHover';
import SentenceBreakdownTargetLangWord from '@/components/custom/SentenceBreakdown/SentenceBreakdownTargetLangWord';
import getColorByIndex from '@/utils/get-color-by-index';
import {
  hiddenDefinitionStyle,
  isHskLevelHidden,
  useHiddenHskLevels,
} from '@/app/hsk/hidden-hsk-levels';
import { pinyinByWord, WordWithPinyin } from '@/app/hsk/word-pinyin';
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
}: {
  pieces: BreakdownPiece[];
  languageSelectedState: string;
  testId: string;
  withTopMargin?: boolean;
  chip?: boolean;
  wordsState?: BreakdownSavedWord[];
  onSavePiece?: (
    isGoogle: boolean,
    surfaceForm: string,
    meaning: string,
  ) => void;
  sentenceId?: string;
  /** Karaoke: the vocab index being spoken; its Chinese is tinted. */
  activeIndex?: number;
}) {
  const hiddenHskLevels = useHiddenHskLevels();
  const addSpace = !isTrimmedLang(languageSelectedState as LanguageEnum);
  const activeClass = (index: number) =>
    index === activeIndex ? 'rounded-sm bg-sky-400/45' : undefined;
  const readings =
    languageSelectedState === chinese
      ? pinyinByWord(pieces, hiddenHskLevels)
      : [];

  return (
    <span
      data-testid={testId}
      className={
        chip
          ? `mx-auto flex w-fit max-w-full flex-wrap justify-center px-1.5 py-0.5 text-base leading-tight ${PLAYBACK_CAPTION_PLATE_CLASS} ${withTopMargin ? 'mt-0.5' : ''}`
          : `flex flex-wrap justify-center text-base ${withTopMargin ? 'mt-0.5' : ''}`
      }
    >
      {pieces.map((piece, position) => {
        const color = getColorByIndex(piece.index);
        const definitionHidden = isHskLevelHidden(
          hiddenHskLevels,
          piece.hskLevel,
        );
        const saved = wordIsSaved(piece.surfaceForm, wordsState);
        const active = piece.index === activeIndex ? 'on' : undefined;

        return (
          <WordWithPinyin
            key={`${piece.surfaceForm}-${piece.index}`}
            reading={readings[position]}
            color={color}
          >
            {onSavePiece ? (
              <span
                className={`pointer-events-auto ${activeClass(piece.index) ?? ''}`}
                data-active={active}
              >
                {saved ? (
                  <SentenceBreakdownTargetLangWord
                    color={color}
                    wordIsSaved={saved}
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
                  />
                )}
                {addSpace ? '\u00A0' : ''}
              </span>
            ) : (
              <span
                style={
                  definitionHidden ? hiddenDefinitionStyle(color) : { color }
                }
                className={activeClass(piece.index)}
                data-active={active}
              >
                {piece.surfaceForm}
                {addSpace ? '\u00A0' : ''}
              </span>
            )}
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
  const hiddenHskLevels = useHiddenHskLevels();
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
            meaning:
              pieceMeaning && pieceMeaning.toLowerCase() !== 'n/a'
                ? pieceMeaning
                : '',
          },
        ];
      })
    : [];
  const visiblePieces = showBreakdown ? pieces : [];
  const wordMeanings = visiblePieces.filter(
    (piece) =>
      piece.meaning && !isHskLevelHidden(hiddenHskLevels, piece.hskLevel),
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
      {hasBreakdown ? (
        <span
          data-testid='learning-screen-review-sentence-breakdown-mark'
          className='pointer-events-none absolute top-1/2 left-1 z-10 -translate-y-1/2 text-[10px] leading-none opacity-70'
          aria-hidden
        >
          🧱
        </span>
      ) : null}
      {visiblePieces.length > 0 ? (
        <ColoredPhraseBreakdown
          pieces={visiblePieces}
          languageSelectedState={languageSelectedState}
          testId='learning-screen-review-sentence-target-lang'
          wordsState={wordsState}
          onSavePiece={onSavePiece}
          sentenceId={sentenceId}
        />
      ) : (
        <span
          data-testid='learning-screen-review-sentence-target-lang'
          className='text-base text-white'
        >
          {targetLang}
        </span>
      )}
      {wordMeanings.length > 0 ? (
        <span
          data-testid='learning-screen-review-sentence-word-meanings'
          className='mt-0.5 flex flex-wrap justify-center gap-x-1 text-xs leading-tight'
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
          className={`mt-0.5 block text-xs leading-tight ${PLAYBACK_CAPTION_SECONDARY_TEXT_CLASS}`}
        >
          {referenceLine}
        </span>
      ) : null}
    </>
  );
};

export default ReviewSentenceOverlayText;
