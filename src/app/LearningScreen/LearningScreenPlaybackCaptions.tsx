'use client';

import {
  RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import {
  useFetchData,
  type HandleSaveWordCallTypes,
} from '@/app/Providers/FetchDataProvider';
import { TargetLangFormattedChunk } from '@/app/types/content-types';
import HighlightedText from '@/components/custom/HighlightedText';
import getColorByIndex from '@/utils/get-color-by-index';
import { hasWordLabels } from '@/app/word-levels/word-readings';
import { useIsDefinitionHidden } from '@/app/word-levels/hidden-definitions';
import {
  CAPTION_TEXT_SIZE_CLASS,
  PLAYBACK_CAPTION_PLATE_CLASS,
  PLAYBACK_CAPTION_SECONDARY_TEXT_CLASS,
} from './playbackCaptionSurface';
import {
  BreakdownSavedWord,
  ColoredPhraseBreakdown,
  breakdownPieceSaveHandler,
} from './ReviewSentenceOverlayText';
import { SentenceBreakdownOverlayBrick } from './SentenceBreakdownOverlayBrick';
import {
  captionPositionStyle,
  useCaptionPosition,
} from './captionPosition';
import CaptionDragHandle from './CaptionDragHandle';
import CaptionLabelledWords from './CaptionLabelledWords';
import { useCaptionPlacement } from './useCaptionPlacement';
import { useRevealedWords } from './useRevealedWords';
import useLearningScreen from './useLearningScreen';
import TimedVocabText, { useActiveTimedWord } from './TimedVocabText';
import { hasTimedWords } from './utils/precise-timing';

type CaptionMediaRef = RefObject<HTMLVideoElement | HTMLAudioElement | null>;
const NO_VOCAB: NonNullable<PlaybackCaptionSentence['vocab']> = [];

export type PlaybackCaptionSentence = {
  id?: string;
  targetLang: string;
  baseLang: string;
  meaning?: string;
  sentenceStructure?: string;
  time?: number;
  vocab?: Array<{
    surfaceForm?: string;
    meaning?: string;
    hskLevel?: number | null;
    jlptLevel?: number | null;
    commonRank?: number | null;
    transliteration?: string;
    romaji?: string;
    time?: number;
    endTime?: number;
  }>;
  targetLangformatted?: TargetLangFormattedChunk[];
};

function captionBreakdownPieces(sentence: PlaybackCaptionSentence) {
  if (!sentence.sentenceStructure) return [];
  return (sentence.vocab ?? []).flatMap((item, index) => {
    const surfaceForm = item.surfaceForm?.trim();
    if (!surfaceForm) return [];
    const meaning = item.meaning?.trim() ?? '';
    return [
      {
        surfaceForm,
        index,
        hskLevel: item.hskLevel,
        jlptLevel: item.jlptLevel,
        commonRank: item.commonRank,
        transliteration: item.transliteration,
        romaji: item.romaji,
        meaning: meaning && meaning.toLowerCase() !== 'n/a' ? meaning : '',
      },
    ];
  });
}

function captionSentenceMeaning(sentence: PlaybackCaptionSentence) {
  const meaning = sentence.meaning?.trim() ?? '';
  if (!meaning || meaning === 'n/a') return '';
  return meaning;
}

function captionEnglish(sentence: PlaybackCaptionSentence) {
  return captionSentenceMeaning(sentence) || (sentence.baseLang?.trim() ?? '');
}

const CAPTION_MOVE_MS = 450;

type CaptionBox = {
  left: number;
  top: number;
  width: number;
  height: number;
};

function captionBox(node: HTMLElement): CaptionBox {
  return {
    left: node.offsetLeft,
    top: node.offsetTop,
    width: node.offsetWidth,
    height: node.offsetHeight,
  };
}

function slideCaption(node: HTMLElement, from: CaptionBox, to: CaptionBox) {
  if (!to.height || !from.height || typeof node.animate !== 'function') return;

  const scale = from.height / to.height;
  const dx = from.left + from.width / 2 - (to.left + to.width / 2);
  const dy = from.top + from.height / 2 - (to.top + to.height / 2);
  if (Math.abs(dy) < 0.5 && Math.abs(scale - 1) < 0.02) return;

  node.getAnimations?.().forEach((animation) => animation.cancel());
  node.animate(
    [
      { transform: `translate(${dx}px, ${dy}px) scale(${scale})` },
      { transform: 'none' },
    ],
    { duration: CAPTION_MOVE_MS, easing: 'ease', fill: 'both' },
  );
}

function fadeCaptionIn(node: HTMLElement) {
  if (typeof node.animate !== 'function') return;
  node.getAnimations?.().forEach((animation) => animation.cancel());
  node.animate(
    [
      { opacity: 0, transform: 'translateY(8px)' },
      { opacity: 1, transform: 'none' },
    ],
    { duration: CAPTION_MOVE_MS, easing: 'ease', fill: 'both' },
  );
}

function CaptionLine({
  sentence,
  showEnglish,
  testId,
  breakingDown = false,
  reviewed = false,
  showBreakdown = false,
  languageSelectedState = '',
  wordsState,
  onSaveWord,
  originalContext,
  timedVocabMediaRef,
}: {
  sentence: PlaybackCaptionSentence;
  showEnglish: boolean;
  testId: string;
  /** With exact timing, highlight vocab by time/endTime against this media. */
  timedVocabMediaRef?: CaptionMediaRef;
  breakingDown?: boolean;
  reviewed?: boolean;
  showBreakdown?: boolean;
  languageSelectedState?: string;
  wordsState?: BreakdownSavedWord[];
  onSaveWord?: (params: HandleSaveWordCallTypes) => void;
  originalContext?: string;
}) {
  const isDefinitionHidden = useIsDefinitionHidden();
  const english = captionEnglish(sentence);
  const openedBreakdownMeaning = showBreakdown
    ? captionSentenceMeaning(sentence)
    : '';
  const referenceLine = showEnglish ? english : openedBreakdownMeaning;
  const hasBreakdown = Boolean(sentence.sentenceStructure);
  const { pieces, toggleRevealed } = useRevealedWords(
    sentence.id ?? sentence.targetLang,
    showBreakdown ? captionBreakdownPieces(sentence) : [],
  );
  const wordMeanings = pieces.filter(
    (piece) => piece.meaning && !isDefinitionHidden(piece),
  );
  // Karaoke on the breakdown: the spoken piece's Chinese is tinted (the
  // colours link it to its pinyin and English).
  const activePieceIndex = useActiveTimedWord(
    pieces.length > 0 && hasTimedWords(sentence.vocab)
      ? timedVocabMediaRef
      : undefined,
    sentence.vocab ?? NO_VOCAB,
  );
  const onSavePiece = breakdownPieceSaveHandler({
    onSaveWord,
    sentenceId: sentence.id,
    contextSentence: sentence.targetLang,
    originalContext,
    time: sentence.time,
  });
  const withLabels = hasWordLabels(languageSelectedState);
  // Chinese, Japanese and French breakdowns carry their definitions as labels around the words.
  const labelled = withLabels && pieces.length > 0;
  const plateRef = useRef<HTMLDivElement>(null);
  useCaptionPlacement(plateRef, withLabels, useCaptionPosition());
  const plainCaption = pieces.length === 0;
  const canSelectPlainCaption =
    plainCaption && Boolean(onSaveWord) && Boolean(sentence.id);
  const targetRef = useRef<HTMLParagraphElement>(null);
  const promptRef = useRef<HTMLDivElement>(null);
  const [selectionText, setSelectionText] = useState('');
  const [selectionAnchor, setSelectionAnchor] = useState<{
    left: number;
    top: number;
  } | null>(null);
  const [selectionSaving, setSelectionSaving] = useState(false);

  useEffect(() => {
    if (canSelectPlainCaption) return;
    setSelectionText('');
    setSelectionAnchor(null);
  }, [canSelectPlainCaption]);

  useEffect(() => {
    if (!canSelectPlainCaption) return;

    const handleSelectionEnd = () => {
      const selection = window.getSelection();
      const selectedText = selection?.toString().trim() ?? '';
      const anchorNode = selection?.anchorNode;
      if (!anchorNode || !targetRef.current?.contains(anchorNode)) return;
      if (!selectedText || !selection?.rangeCount) {
        setSelectionText('');
        setSelectionAnchor(null);
        return;
      }
      const rect = selection.getRangeAt(0).getBoundingClientRect();
      const box =
        rect.width || rect.height
          ? rect
          : targetRef.current.getBoundingClientRect();
      setSelectionText(selectedText);
      setSelectionAnchor({
        left: box.left + box.width / 2,
        top: box.top,
      });
    };

    document.addEventListener('mouseup', handleSelectionEnd);
    document.addEventListener('touchend', handleSelectionEnd);
    return () => {
      document.removeEventListener('mouseup', handleSelectionEnd);
      document.removeEventListener('touchend', handleSelectionEnd);
    };
  }, [canSelectPlainCaption]);

  useEffect(() => {
    if (!selectionText) return;

    const handleClickOutside = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (targetRef.current?.contains(target)) return;
      if (promptRef.current?.contains(target)) return;
      setSelectionText('');
      setSelectionAnchor(null);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside, {
      passive: true,
    });
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [selectionText]);

  const handleSaveSelection = async (isGoogle: boolean) => {
    if (!onSaveWord || !sentence.id || !selectionText) return;
    setSelectionSaving(true);
    try {
      await onSaveWord({
        highlightedWord: selectionText,
        highlightedWordSentenceId: sentence.id,
        contextSentence: sentence.targetLang,
        isGoogle,
        originalContext,
        time: sentence.time,
      });
    } finally {
      setSelectionSaving(false);
      setSelectionText('');
      setSelectionAnchor(null);
      window.getSelection()?.removeAllRanges();
    }
  };

  return (
    <div
      ref={plateRef}
      data-caption-plate
      data-caption-id={sentence.id}
      data-caption-role='current'
      data-caption-reviewed={reviewed ? 'on' : 'off'}
      className={`relative overflow-hidden ${breakingDown ? 'opacity-60 ' : ''}${reviewed ? 'border border-amber-500 ' : ''}pl-[1.25em] pr-[0.75em] ${PLAYBACK_CAPTION_PLATE_CLASS} max-w-[90%] py-[0.25em] ${CAPTION_TEXT_SIZE_CLASS}`}
    >
      <CaptionDragHandle
        hasBreakdown={hasBreakdown}
        markTestId={`${testId}-breakdown-mark`}
      />
      {breakingDown ? <SentenceBreakdownOverlayBrick /> : null}
      {labelled ? (
        <CaptionLabelledWords
          pieces={pieces}
          languageSelectedState={languageSelectedState}
          isDefinitionHidden={isDefinitionHidden}
          testId={`${testId}-target`}
          wordsState={wordsState}
          onSavePiece={onSavePiece}
          sentenceId={sentence.id}
          activeIndex={activePieceIndex}
          onToggleRevealed={toggleRevealed}
        />
      ) : pieces.length > 0 ? (
        <ColoredPhraseBreakdown
          pieces={pieces}
          languageSelectedState={languageSelectedState}
          testId={`${testId}-target`}
          wordsState={wordsState}
          onSavePiece={onSavePiece}
          sentenceId={sentence.id}
          activeIndex={activePieceIndex}
          onToggleRevealed={toggleRevealed}
        />
      ) : (
        <>
        <p
          ref={targetRef}
          data-caption-line
          data-testid={`${testId}-target`}
          className={`leading-tight${canSelectPlainCaption ? ' pointer-events-auto select-text' : ''}`}
        >
          {timedVocabMediaRef && hasTimedWords(sentence.vocab) ? (
            <TimedVocabText
              text={sentence.targetLang}
              words={sentence.vocab ?? []}
              mediaRef={timedVocabMediaRef}
              testId={`${testId}-timed`}
            />
          ) : sentence.targetLangformatted?.length
            ? sentence.targetLangformatted.map((chunk, index) => {
                const saved = chunk.savedWords.length > 0;
                return (
                  <span
                    key={`${index}-${chunk.text}`}
                    style={{
                      textDecorationLine: saved ? 'underline' : 'none',
                    }}
                    data-testid={
                      saved ? `underlined-word-${chunk.text}` : undefined
                    }
                  >
                    {chunk.text}
                  </span>
                );
              })
            : sentence.targetLang}
        </p>
        {selectionText && selectionAnchor
          ? createPortal(
              <div
                ref={promptRef}
                data-testid='playback-caption-highlight-prompt'
                className='pointer-events-auto fixed z-50 w-fit -translate-x-1/2 -translate-y-full pb-2.5'
                style={{
                  left: selectionAnchor.left,
                  top: selectionAnchor.top,
                }}
              >
                <HighlightedText
                  isLoadingState={selectionSaving}
                  handleSaveFunc={handleSaveSelection}
                  highlightedTextState={selectionText}
                  focusIcons
                />
              </div>,
              document.body,
            )
          : null}
        </>
      )}
      {!labelled && wordMeanings.length > 0 ? (
        <p
          data-testid={`${testId}-word-meanings`}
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
        </p>
      ) : null}
      {referenceLine ? (
        <p
          data-testid={`${testId}-base`}
          className={`mt-0.5 text-[0.75em] leading-tight ${PLAYBACK_CAPTION_SECONDARY_TEXT_CLASS}`}
        >
          {referenceLine}
        </p>
      ) : null}
    </div>
  );
}

export function PlaybackCaptionStack({
  previous,
  current,
  showEnglish,
  breakingDown = false,
  reviewed = false,
  showBreakdown = false,
  languageSelectedState = '',
  wordsState,
  onSaveWord,
  originalContext,
  timedVocabMediaRef,
}: {
  previous: PlaybackCaptionSentence | null;
  current: PlaybackCaptionSentence | null;
  showEnglish: boolean;
  breakingDown?: boolean;
  reviewed?: boolean;
  showBreakdown?: boolean;
  languageSelectedState?: string;
  wordsState?: BreakdownSavedWord[];
  onSaveWord?: (params: HandleSaveWordCallTypes) => void;
  originalContext?: string;
  timedVocabMediaRef?: CaptionMediaRef;
}) {
  const position = useCaptionPosition();
  const containerRef = useRef<HTMLDivElement>(null);
  const boxesRef = useRef(new Map<string, CaptionBox>());
  const lastCurrentIdRef = useRef<string | null>(null);
  const currentTarget = current?.targetLang?.trim() ?? '';
  const layoutKey = `${previous?.id ?? ''}|${current?.id ?? ''}`;

  useLayoutEffect(() => {
    const root = containerRef.current;
    if (!root || !current?.id) return;

    const jumped =
      lastCurrentIdRef.current != null &&
      previous?.id != null &&
      previous.id !== lastCurrentIdRef.current;
    if (jumped) {
      boxesRef.current.clear();
    }

    const reduceMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)',
    )?.matches;
    const nodes = [
      ...root.querySelectorAll<HTMLElement>('[data-caption-id]'),
    ];
    const seen = new Set<string>();

    for (const node of nodes) {
      const id = node.dataset.captionId;
      if (!id) continue;
      seen.add(id);
      const next = captionBox(node);
      const from = boxesRef.current.get(id);
      if (!reduceMotion && from && !jumped) {
        slideCaption(node, from, next);
      } else if (!reduceMotion && !from && node.dataset.captionRole === 'current') {
        fadeCaptionIn(node);
      }
      boxesRef.current.set(id, next);
    }

    for (const id of boxesRef.current.keys()) {
      if (!seen.has(id)) boxesRef.current.delete(id);
    }
    lastCurrentIdRef.current = current.id;
  }, [layoutKey, current?.id, previous?.id]);

  if (!current || !currentTarget) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      data-testid='playback-captions'
      data-caption-area
      className='pointer-events-none absolute inset-x-0 bottom-2 z-20 flex flex-col items-center gap-2 px-3'
      style={captionPositionStyle(position, '0.5rem')}
    >
      <CaptionLine
        key={current.id ?? 'current'}
        sentence={{ ...current, targetLang: currentTarget }}
        showEnglish={showEnglish}
        testId='playback-caption-current'
        breakingDown={breakingDown}
        reviewed={reviewed}
        showBreakdown={showBreakdown}
        languageSelectedState={languageSelectedState}
        wordsState={wordsState}
        onSaveWord={onSaveWord}
        originalContext={originalContext}
        timedVocabMediaRef={timedVocabMediaRef}
      />
    </div>
  );
}

const LearningScreenPlaybackCaptions = () => {
  const {
    showPlaybackCaptionsState,
    masterPlayComprehensive,
    formattedTranscriptState,
    onlyShowEngState,
    isBreakingDownSentenceArrState,
    playbackCaptionBreakdownId,
    handleSaveWord,
    selectedContentTitleState,
    isPreciseTiming,
    karaokeWordsState,
    breakdownOpenByDefaultState,
    ref,
  } = useLearningScreen();
  const { languageSelectedState, wordsState } = useFetchData();

  if (!showPlaybackCaptionsState) {
    return null;
  }

  const index = masterPlayComprehensive?.index;
  const previous =
    typeof index === 'number' && index > 0
      ? (formattedTranscriptState[index - 1] ?? null)
      : null;

  return (
    <PlaybackCaptionStack
      previous={previous}
      current={masterPlayComprehensive ?? null}
      showEnglish={!onlyShowEngState}
      breakingDown={Boolean(
        masterPlayComprehensive?.id &&
          isBreakingDownSentenceArrState.includes(masterPlayComprehensive.id),
      )}
      reviewed={Boolean(masterPlayComprehensive?.reviewData?.due)}
      // With breakdowns open by default, the breakdown action flips a
      // sentence closed (and open again) instead of open.
      showBreakdown={
        (playbackCaptionBreakdownId === masterPlayComprehensive?.id) !==
          Boolean(breakdownOpenByDefaultState) &&
        Boolean(masterPlayComprehensive?.sentenceStructure)
      }
      languageSelectedState={languageSelectedState}
      wordsState={wordsState}
      onSaveWord={handleSaveWord}
      originalContext={selectedContentTitleState}
      timedVocabMediaRef={
        isPreciseTiming && karaokeWordsState ? ref : undefined
      }
    />
  );
};

export default LearningScreenPlaybackCaptions;
