'use client';
// 
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import LoadingSpinner from '@/components/custom/LoadingSpinner';
import useLearningScreen from './useLearningScreen';
import { useFetchData } from '@/app/Providers/FetchDataProvider';
import { chinese, isTrimmedLang, type LanguageEnum } from '@/app/languages';
import SnippetReview from '@/components/custom/SnippetReview';
import {
  getButtonMap,
  isGamepadButtonHeld,
} from '@/app/LearningScreen/experimental/gamepadButtonMap';
import {
  getCurrentTimeRangePhase,
  getSentenceTimeRange,
  getTimeRangeProgress,
  type ReviewTimeRangePhase,
} from './learning-screen-review-time-range';
import {
  captionPositionStyle,
  useCaptionPosition,
} from './captionPosition';
import { useCaptionPlacement } from './useCaptionPlacement';
import {
  CAPTION_TEXT_SIZE_CLASS,
  PLAYBACK_CAPTION_PLATE_CLASS,
} from './playbackCaptionSurface';
import { SentenceBreakdownOverlayBrick } from './SentenceBreakdownOverlayBrick';
import ReviewSentenceOverlayText from './ReviewSentenceOverlayText';
import SentenceSnippetClips from './sentence-snippets/SentenceSnippetClips';
import CustomSnippetReviewText from './sentence-snippets/CustomSnippetReviewText';
import { useCustomSnippetProgress } from './sentence-snippets/useCustomSnippetProgress';
import ReviewProgressBar from './ReviewProgressBar';
import { findBrokenDownSentenceMeaning, findSavedWordBreakdown, findWordContextSentence, splitSentenceAroundPhrase } from './find-breakdown-pieces-for-phrase';
import {
  studiedWordContainsAnotherSavedWord,
  studiedWordIsInsideAnotherSavedWord,
} from './saved-word-containment';
import ReviewWordClueChips, { revealRandomClue } from './ReviewWordClueChips';
import { findLooseClueSegments, type ClueSegment } from './clue-segments';
import {
  getReviewOverlayWaitSnapshot,
  subscribeReviewOverlayWait,
} from './reviewOverlayWait';

const WORD_OVERLAY_LINE_CLASS = `mx-auto block w-fit max-w-full px-1.5 py-0.5 leading-tight ${PLAYBACK_CAPTION_PLATE_CLASS}`;

function snippetBreakdownIsRunning(
  snippet: {
    time: number;
    isContracted?: boolean;
    vocab?: Array<{ sentenceId?: string }>;
  },
  breakingDownIds: string[],
  sentenceMap: Record<string, { time?: number; nextSentence?: number | null }>,
) {
  if (breakingDownIds.length === 0) return false;

  const listed = (snippet.vocab ?? []).some(
    (item) => item.sentenceId && breakingDownIds.includes(item.sentenceId),
  );
  if (listed) return true;

  const contraction = snippet.isContracted ? 0.75 : 1.5;
  const windowStart = snippet.time - contraction;
  const windowEnd = snippet.time + contraction;
  return breakingDownIds.some((id) => {
    const sentence = sentenceMap[id];
    if (!sentence || typeof sentence.time !== 'number') return false;
    const sentenceEnd = sentence.nextSentence ?? Number.POSITIVE_INFINITY;
    return sentence.time < windowEnd && sentenceEnd > windowStart;
  });
}

const WORD_SENTENCE_HOLD_MS = 180;

export function reviewWordLinesMatch(details: string, transliteration: string) {
  const normalize = (value: string) => value.trim().replace(/\s+/g, ' ');
  const left = normalize(details);
  const right = normalize(transliteration);
  return left.length > 0 && left === right;
}
const CLOSED_WORD_DEFINITION_LENGTH = 60;

function closedWordDefinition(definition: string) {
  if (definition.length <= CLOSED_WORD_DEFINITION_LENGTH) {
    return definition;
  }
  return `${definition.slice(0, CLOSED_WORD_DEFINITION_LENGTH).trimEnd()}…`;
}

function ReviewOverlayPanel({
  children,
  timeRangePhase = null,
  expanded = false,
  progress = null,
  anchor = 'bottom',
  plain = false,
  liftForCaptions = false,
  busy = false,
  breakingDown = false,
  movable = false,
  progressBarProps,
}: {
  children: React.ReactNode;
  progressBarProps?: { testId: string; label: string };
  timeRangePhase?: ReviewTimeRangePhase | null;
  expanded?: boolean;
  progress?: number | null;
  anchor?: 'top' | 'bottom';
  plain?: boolean;
  liftForCaptions?: boolean;
  busy?: boolean;
  breakingDown?: boolean;
  /** Follows the captions' dragged position. */
  movable?: boolean;
}) {
  const textClassName = plain
    ? 'text-sm font-medium leading-tight break-words text-white'
    : 'text-sm font-medium break-words text-white';

  const showProgress = progress != null && Number.isFinite(progress);

  const containerClassName = expanded
    ? 'pointer-events-auto relative mx-auto flex max-h-[50%] w-fit max-w-[calc(100%-1rem)] flex-col items-center overflow-y-auto'
    : plain
      ? 'pointer-events-auto relative mx-auto w-fit max-w-[66.666%] px-1 py-0.5 text-white'
      : `pointer-events-auto relative mx-auto w-fit max-w-[66.666%] overflow-hidden px-4 py-1.5 ${PLAYBACK_CAPTION_PLATE_CLASS}`;

  const position = useCaptionPosition();
  const moved = movable ? captionPositionStyle(position) : undefined;
  const plateRef = useRef<HTMLDivElement>(null);
  useCaptionPlacement(plateRef, false, position);

  return (
    <div
      data-testid='review-overlay-stage'
      className={`pointer-events-none absolute inset-0 flex flex-col items-center ${anchor === 'top' ? 'justify-start' : 'justify-end'} ${liftForCaptions && anchor === 'bottom' ? 'pb-28' : ''}`}
      style={moved && { ...moved, top: `${position.y}%` }}
    >
      <div
        ref={movable ? plateRef : undefined}
        data-caption-plate={movable || undefined}
        className={`${containerClassName}${busy || breakingDown ? ' opacity-60' : ''}`}
        data-review-wait={busy ? 'on' : 'off'}
        data-sentence-breakdown={breakingDown ? 'on' : 'off'}
        data-testid={
          expanded ? 'learning-screen-review-snippet-focus-text' : undefined
        }
      >
        {busy ? (
          <span
            data-testid='review-overlay-wait'
            className='pointer-events-none absolute inset-0 z-10 flex items-center justify-center'
          >
            <LoadingSpinner />
          </span>
        ) : null}
        {breakingDown ? <SentenceBreakdownOverlayBrick /> : null}
        {showProgress && (
          <ReviewProgressBar
            progress={progress}
            phase={timeRangePhase}
            {...progressBarProps}
          />
        )}
        {expanded ? (
          children
        ) : (
          <div className={`text-center ${textClassName}`}>{children}</div>
        )}
      </div>
    </div>
  );
}

const LearningScreenReviewContentOnScreen = ({
  isRightPanelOpen = false,
}: {
  /** With the panel open the transcript row drives review; clips show there. */
  isRightPanelOpen?: boolean;
}) => {
  const {
    firstElIdInReview,
    firstWordDefinitionInReview,
    firstWordInReviewDisplay,
    postSnippetsMemoized,
    postSentencesMemoized,
    isSavedLoopPlayingState,
    currentTime,
    ref,
    mediaDuration,
    sentenceMapMemoized,
    threeSecondLoopState,
    isVideoPlaying,
    handleUpdateSnippet,
    isBreakingDownSentenceArrState,
    handleBreakdownSentence,
    getSentenceDataOfOverlappingWordsDuringSave,
    selectedContentTitleState,
    handleSaveWord,
    handleDeleteWordDataProvider,
    setThreeSecondLoopState,
    setContractThreeSecondLoopState,
    handleLoopReviewMode,
    isInReviewMode,
    onlyShowEngState,
    showPlaybackCaptionsState,
    playbackCaptionBreakdownId,
    sentenceSnippets,
    postCustomSnippetsMemoized,
  } = useLearningScreen();
  const { languageSelectedState, wordsState } = useFetchData();
  const reviewWaitId = useSyncExternalStore(
    subscribeReviewOverlayWait,
    getReviewOverlayWaitSnapshot,
    getReviewOverlayWaitSnapshot,
  );

  const [showWordDetailsState, setShowWordDetailsState] = useState(false);
  const [showWordSentenceState, setShowWordSentenceState] = useState(false);
  const [liveTime, setLiveTime] = useState(currentTime);
  const quickReviewToggleFiredRef = useRef(false);
  const wordSentenceHoldStartedAtRef = useRef<number | null>(null);
  const showWordDetailsRef = useRef(false);
  const [revealedCluesState, setRevealedCluesState] = useState<number[]>([]);
  const clueCountRef = useRef(0);
  const clueAPressedRef = useRef(false);
  showWordDetailsRef.current = showWordDetailsState;

  const playingReviewedSnippet = useMemo(() => {
    if (!isInReviewMode || !isSavedLoopPlayingState) {
      return undefined;
    }
    return postSnippetsMemoized.find(
      (snippet) => snippet.id === isSavedLoopPlayingState,
    );
  }, [isInReviewMode, isSavedLoopPlayingState, postSnippetsMemoized]);

  const firstSentenceInReview = useMemo(
    () => postSentencesMemoized.find((sentence) => sentence.id === firstElIdInReview),
    [postSentencesMemoized, firstElIdInReview],
  );

  const sentenceTargetLang = firstSentenceInReview?.targetLang?.trim() || '';
  const sentenceBaseLang = firstSentenceInReview?.baseLang?.trim() || '';
  const sentenceMeaning = firstSentenceInReview?.meaning?.trim() || '';
  const showSentenceEnglish =
    !onlyShowEngState &&
    (sentenceMeaning.length > 0 || sentenceBaseLang.length > 0);

  const isFirstSentenceInReview =
    Boolean(firstSentenceInReview) && sentenceTargetLang.length > 0;
  const showSentenceOverlay =
    isFirstSentenceInReview && !playingReviewedSnippet;

  const sentenceMapEntry = firstElIdInReview
    ? sentenceMapMemoized[firstElIdInReview]
    : undefined;

  useEffect(() => {
    if (!isVideoPlaying || !showSentenceOverlay) return;

    let frame = 0;
    const tick = () => {
      const time = ref.current?.currentTime;
      if (typeof time === 'number' && Number.isFinite(time)) {
        setLiveTime(time);
      }
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isVideoPlaying, showSentenceOverlay, ref]);

  const sentencePlayhead =
    isVideoPlaying && showSentenceOverlay ? liveTime : currentTime;

  const sentenceTimeRange = useMemo(() => {
    if (!sentenceMapEntry) {
      return null;
    }
    return getSentenceTimeRange(sentenceMapEntry, mediaDuration);
  }, [sentenceMapEntry, mediaDuration]);

  const sentenceTimeRangePhase = useMemo(() => {
    if (!sentenceTimeRange) {
      return null;
    }
    return getCurrentTimeRangePhase(
      sentencePlayhead,
      sentenceTimeRange.startTime,
      sentenceTimeRange.endTime,
    );
  }, [sentenceTimeRange, sentencePlayhead]);

  const sentenceProgress = useMemo(() => {
    if (!sentenceTimeRange) {
      return 0;
    }
    return getTimeRangeProgress(
      sentencePlayhead,
      sentenceTimeRange.startTime,
      sentenceTimeRange.endTime,
    );
  }, [sentenceTimeRange, sentencePlayhead]);

  const phonetic = firstWordInReviewDisplay?.phonetic?.trim() ?? '';
  const transliteration = firstWordInReviewDisplay?.transliteration?.trim() ?? '';
  const surfaceForm = firstWordInReviewDisplay?.surfaceForm?.trim() ?? '';
  const baseForm = firstWordInReviewDisplay?.baseForm?.trim() ?? '';
  const phoneticOnFormsLine =
    phonetic &&
    phonetic.replace(/\s/g, '').toLowerCase() !==
      transliteration.replace(/\s/g, '').toLowerCase()
      ? phonetic
      : '';

  const showWordOverlay = Boolean(firstElIdInReview && firstWordDefinitionInReview);
  const studiedWordForms = useMemo(
    () =>
      firstElIdInReview
        ? { id: firstElIdInReview, surfaceForm, baseForm }
        : null,
    [firstElIdInReview, surfaceForm, baseForm],
  );
  const showSavedWordContainment = useMemo(
    () => studiedWordIsInsideAnotherSavedWord(studiedWordForms, wordsState),
    [studiedWordForms, wordsState],
  );
  const showSavedWordContainer = useMemo(
    () => studiedWordContainsAnotherSavedWord(studiedWordForms, wordsState),
    [studiedWordForms, wordsState],
  );

  const wordPhrasePieces = useMemo(() => {
    const surfaceForm = firstWordInReviewDisplay?.surfaceForm;
    if (!surfaceForm) {
      return null;
    }
    const contextId = firstWordInReviewDisplay?.contextId;
    const contextSentence = contextId
      ? sentenceMapMemoized[contextId]
      : undefined;
    return findSavedWordBreakdown(
      surfaceForm,
      Object.values(sentenceMapMemoized),
      contextSentence,
    );
  }, [firstWordInReviewDisplay, sentenceMapMemoized]);

  const clueSegments = useMemo<ClueSegment[] | null>(() => {
    if (wordPhrasePieces) {
      return wordPhrasePieces;
    }
    const surfaceForm = firstWordInReviewDisplay?.surfaceForm;
    if (!surfaceForm) {
      return null;
    }
    const contextId = firstWordInReviewDisplay?.contextId;
    return findLooseClueSegments(
      surfaceForm,
      Object.values(sentenceMapMemoized),
      contextId ? sentenceMapMemoized[contextId] : undefined,
      isTrimmedLang(languageSelectedState as LanguageEnum),
    );
  }, [
    wordPhrasePieces,
    firstWordInReviewDisplay,
    sentenceMapMemoized,
    languageSelectedState,
  ]);

  clueCountRef.current = clueSegments?.length ?? 0;
  const revealClue = () =>
    setRevealedCluesState((prev) =>
      revealRandomClue(prev, clueCountRef.current),
    );

  const breakdownShowsReading =
    Boolean(wordPhrasePieces) && languageSelectedState === chinese;

  const shownWordForms = new Set<string>();
  if (wordPhrasePieces?.length) {
    shownWordForms.add(wordPhrasePieces.map((piece) => piece.surfaceForm).join(''));
    shownWordForms.add(
      wordPhrasePieces.map((piece) => piece.surfaceForm).join(' '),
    );
  }
  const compactWordDetailsText = [surfaceForm, baseForm, phoneticOnFormsLine]
    .filter((part) => {
      if (!part || shownWordForms.has(part)) {
        return false;
      }
      shownWordForms.add(part);
      return true;
    })
    .join(' - ');
  const transliterationRepeatsDetails = reviewWordLinesMatch(
    compactWordDetailsText,
    transliteration,
  );

  const wordContextSentenceText = useMemo(() => {
    const surface = firstWordInReviewDisplay?.surfaceForm?.trim();
    if (!surface) {
      return null;
    }
    const contextId = firstWordInReviewDisplay?.contextId;
    const contextSentence = contextId
      ? sentenceMapMemoized[contextId]
      : undefined;
    return findWordContextSentence(
      surface,
      Object.values(sentenceMapMemoized),
      contextSentence,
    );
  }, [firstWordInReviewDisplay, sentenceMapMemoized]);

  const wordSentenceMeaning = useMemo(() => {
    const surface = firstWordInReviewDisplay?.surfaceForm?.trim();
    if (!surface) {
      return null;
    }
    const contextId = firstWordInReviewDisplay?.contextId;
    const contextSentence = contextId
      ? sentenceMapMemoized[contextId]
      : undefined;
    const meaning = findBrokenDownSentenceMeaning(
      surface,
      Object.values(sentenceMapMemoized),
      contextSentence,
    );
    return meaning && meaning !== firstWordDefinitionInReview?.trim()
      ? meaning
      : null;
  }, [
    firstWordInReviewDisplay,
    sentenceMapMemoized,
    firstWordDefinitionInReview,
  ]);

  useEffect(() => {
    setShowWordDetailsState(false);
    showWordDetailsRef.current = false;
    setShowWordSentenceState(false);
    wordSentenceHoldStartedAtRef.current = null;
    setRevealedCluesState([]);
  }, [firstElIdInReview]);

  useEffect(() => {
    if (!firstWordInReviewDisplay) return;

    let frameId = 0;
    const handleGamepadPress = () => {
      const gamepads = navigator.getGamepads?.();
      let sawGamepad = false;
      let aPressed = false;
      let rPressed = false;

      if (gamepads) {
        for (const gamepad of gamepads) {
          if (!gamepad) continue;
          sawGamepad = true;
          const map = getButtonMap(gamepad);
          aPressed =
            aPressed || isGamepadButtonHeld(gamepad.buttons, map.A_BTN);
          rPressed =
            rPressed || isGamepadButtonHeld(gamepad.buttons, map.R1_BTN);
        }
      }

      if (!sawGamepad) {
        frameId = requestAnimationFrame(handleGamepadPress);
        return;
      }

      const aJustPressed = aPressed && !clueAPressedRef.current;
      clueAPressedRef.current = aPressed;
      if (
        aJustPressed &&
        !rPressed &&
        showWordDetailsRef.current &&
        clueCountRef.current > 0
      ) {
        setRevealedCluesState((prev) =>
          revealRandomClue(prev, clueCountRef.current),
        );
      }

      if (aPressed && rPressed && !quickReviewToggleFiredRef.current) {
        setShowWordDetailsState((prev) => {
          const next = !prev;
          showWordDetailsRef.current = next;
          return next;
        });
        setShowWordSentenceState(false);
        wordSentenceHoldStartedAtRef.current = null;
        quickReviewToggleFiredRef.current = true;
        frameId = requestAnimationFrame(handleGamepadPress);
        return;
      }

      if (!aPressed || !rPressed) {
        quickReviewToggleFiredRef.current = false;
      }

      if (showWordDetailsRef.current && aPressed) {
        if (wordSentenceHoldStartedAtRef.current == null) {
          wordSentenceHoldStartedAtRef.current = performance.now();
        } else if (
          performance.now() - wordSentenceHoldStartedAtRef.current >=
          WORD_SENTENCE_HOLD_MS
        ) {
          setShowWordSentenceState(true);
          setRevealedCluesState((prev) =>
            prev.length === clueCountRef.current
              ? prev
              : Array.from({ length: clueCountRef.current }, (_, i) => i),
          );
        }
      } else if (!aPressed) {
        wordSentenceHoldStartedAtRef.current = null;
      }

      frameId = requestAnimationFrame(handleGamepadPress);
    };

    frameId = requestAnimationFrame(handleGamepadPress);
    return () => cancelAnimationFrame(frameId);
  }, [firstWordInReviewDisplay]);

  const firstCustomSnippetInReview = isInReviewMode
    ? postCustomSnippetsMemoized?.find(
        (snippet) => snippet.id === firstElIdInReview,
      )
    : undefined;
  const customSnippetProgress = useCustomSnippetProgress(
    firstCustomSnippetInReview,
    Boolean(firstCustomSnippetInReview),
  );

  if (!isInReviewMode) {
    // Outside review mode, show the playing sentence's custom snippets (and a
    // running L1+R2 hold) on the video when the side panel is closed.
    const targetSentenceId = sentenceSnippets?.targetSentenceId;
    if (
      isRightPanelOpen ||
      !targetSentenceId ||
      (sentenceSnippets.clips.length === 0 && !sentenceSnippets.hold)
    ) {
      return null;
    }
    return (
      <ReviewOverlayPanel
        plain
        liftForCaptions={showPlaybackCaptionsState}
      >
        <SentenceSnippetClips sentenceId={targetSentenceId} variant='overlay' />
      </ReviewOverlayPanel>
    );
  }

  const snippetBreakingDown = playingReviewedSnippet
    ? snippetBreakdownIsRunning(
        playingReviewedSnippet,
        isBreakingDownSentenceArrState,
        sentenceMapMemoized,
      )
    : false;

  if (playingReviewedSnippet) {
    return (
      <ReviewOverlayPanel
        expanded
        liftForCaptions={showPlaybackCaptionsState}
        busy={reviewWaitId === playingReviewedSnippet.id}
        breakingDown={snippetBreakingDown}
      >
        <SnippetReview
          variant='overlay'
          snippetData={playingReviewedSnippet}
          handleLoopHere={(params) =>
            handleLoopReviewMode({
              ...params,
              snippetId: playingReviewedSnippet.id,
            })
          }
          isVideoPlaying={isVideoPlaying}
          threeSecondLoopState={threeSecondLoopState}
          handleUpdateSnippetComprehensiveReview={async ({
            snippetData,
            isRemoveReview,
            isSnippetReview,
          }) => {
            await handleUpdateSnippet({
              snippetData,
              isRemoveReview,
              isSnippetReview,
            });
            if (isSnippetReview) {
              setThreeSecondLoopState(null);
              setContractThreeSecondLoopState(false);
            }
          }}
          isReadyForQuickReview={
            firstElIdInReview === playingReviewedSnippet.id
          }
          handleBreakdownSentence={({ sentenceId }) =>
            handleBreakdownSentence({
              sentenceId,
              targetLang: sentenceMapMemoized[sentenceId]?.targetLang || '',
            })
          }
          isBreakingDownSentenceArrState={isBreakingDownSentenceArrState}
          currentTime={currentTime}
          getSentenceDataOfOverlappingWordsDuringSave={(time, highlightedText) => {
            const out = getSentenceDataOfOverlappingWordsDuringSave(
              time,
              highlightedText,
            );
            return typeof out === 'string' ? out : null;
          }}
          selectedContentTitleState={selectedContentTitleState}
          sentenceMapMemoized={sentenceMapMemoized}
          languageSelectedState={languageSelectedState}
          wordsState={wordsState}
          handleSaveWord={handleSaveWord}
          handleDeleteWordDataProvider={handleDeleteWordDataProvider}
        />
      </ReviewOverlayPanel>
    );
  }

  if (firstCustomSnippetInReview) {
    return (
      <ReviewOverlayPanel
        liftForCaptions={showPlaybackCaptionsState}
        busy={reviewWaitId === firstCustomSnippetInReview.id}
        progress={customSnippetProgress?.progress ?? null}
        timeRangePhase={customSnippetProgress?.phase ?? null}
        progressBarProps={{
          testId: 'custom-snippet-review-progress',
          label: 'Custom snippet playback progress',
        }}
      >
        <CustomSnippetReviewText
          snippet={firstCustomSnippetInReview}
          variant='overlay'
          showEnglish={!onlyShowEngState}
        />
      </ReviewOverlayPanel>
    );
  }

  if (isFirstSentenceInReview) {
    return (
      <ReviewOverlayPanel
        key='sentence'
        timeRangePhase={sentenceTimeRangePhase}
        progress={sentenceProgress}
        liftForCaptions={showPlaybackCaptionsState}
        busy={reviewWaitId === firstSentenceInReview?.id}
        breakingDown={
          Boolean(firstSentenceInReview?.id) &&
          isBreakingDownSentenceArrState.includes(firstSentenceInReview.id)
        }
        movable
      >
        {!isRightPanelOpen && firstSentenceInReview?.id ? (
          <SentenceSnippetClips
            sentenceId={firstSentenceInReview.id}
            variant='overlay'
          />
        ) : null}
        <div
          className={`relative -ml-3 pl-[1.25em] ${CAPTION_TEXT_SIZE_CLASS}`}
        >
          <ReviewSentenceOverlayText
            targetLang={sentenceTargetLang}
            baseLang={sentenceBaseLang}
            meaning={sentenceMeaning}
            showEnglish={showSentenceEnglish}
            vocab={firstSentenceInReview?.vocab}
            sentenceStructure={firstSentenceInReview?.sentenceStructure}
            languageSelectedState={languageSelectedState}
            showBreakdown={
              playbackCaptionBreakdownId === firstSentenceInReview?.id
            }
            sentenceId={firstSentenceInReview?.id}
            time={firstSentenceInReview?.time}
            originalContext={selectedContentTitleState}
            wordsState={wordsState}
            onSaveWord={handleSaveWord}
          />
        </div>
      </ReviewOverlayPanel>
    );
  }

  if (!showWordOverlay) {
    return null;
  }

  return (
    <ReviewOverlayPanel
      anchor='top'
      plain
      busy={reviewWaitId === firstElIdInReview}
    >
      <span
        data-testid='learning-screen-review-word-text'
        className={WORD_OVERLAY_LINE_CLASS}
      >
        {showSavedWordContainment ? (
          <span
            role='img'
            aria-label='Part of another saved word'
            data-testid='learning-screen-review-word-containment'
            className='mr-1 inline align-middle'
          >
            🧩
          </span>
        ) : null}
        {showSavedWordContainer ? (
          <span
            role='img'
            aria-label='Contains another saved word'
            data-testid='learning-screen-review-word-container'
            className='mr-1 inline align-middle'
          >
            📦
          </span>
        ) : null}
        {clueSegments && revealedCluesState.length < clueSegments.length ? (
          <span
            data-testid='learning-screen-review-word-clue-count'
            aria-label='Clues revealed'
            className='mr-1 inline align-middle text-[10px] text-white/70 tabular-nums'
          >
            ({revealedCluesState.length}/{clueSegments.length})
          </span>
        ) : null}
        {showWordDetailsState
          ? firstWordDefinitionInReview
          : closedWordDefinition(firstWordDefinitionInReview ?? '')}
      </span>
      {showWordDetailsState && wordSentenceMeaning ? (
        <span
          data-testid='learning-screen-review-word-sentence-meaning'
          className={`${WORD_OVERLAY_LINE_CLASS} mt-0.5`}
        >
          {wordSentenceMeaning}
        </span>
      ) : null}
      {showWordDetailsState && compactWordDetailsText ? (
        <span
          data-testid='learning-screen-review-word-details'
          className={`${WORD_OVERLAY_LINE_CLASS} mt-0.5`}
        >
          {compactWordDetailsText}
        </span>
      ) : null}
      {showWordDetailsState &&
      transliteration &&
      !breakdownShowsReading &&
      !transliterationRepeatsDetails ? (
        <span
          data-testid='learning-screen-review-word-transliteration'
          className={`${WORD_OVERLAY_LINE_CLASS} mt-0.5`}
        >
          {transliteration}
        </span>
      ) : null}
      {showWordDetailsState && clueSegments ? (
        <ReviewWordClueChips
          pieces={clueSegments}
          revealed={revealedCluesState}
          languageSelectedState={languageSelectedState}
          onReveal={revealClue}
        />
      ) : null}
      {showWordDetailsState && showWordSentenceState && wordContextSentenceText ? (
        <span
          data-testid='learning-screen-review-word-sentence'
          className={`${WORD_OVERLAY_LINE_CLASS} mt-0.5 text-xs`}
        >
          {splitSentenceAroundPhrase(wordContextSentenceText, surfaceForm).map(
            (part, index) =>
              part.highlighted ? (
                <span
                  key={`${part.text}-${index}`}
                  data-testid='learning-screen-review-word-sentence-mark'
                  className='rounded-sm bg-amber-400 px-0.5 font-semibold'
                >
                  {part.text}
                </span>
              ) : (
                <span key={`${part.text}-${index}`}>{part.text}</span>
              ),
          )}
        </span>
      ) : null}
    </ReviewOverlayPanel>
  );
};

export default LearningScreenReviewContentOnScreen;
