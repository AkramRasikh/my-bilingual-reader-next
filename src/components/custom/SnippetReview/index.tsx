import LoadingSpinner from '@/components/custom/LoadingSpinner';
import ReviewSRSToggles from '@/components/custom/ReviewSRSToggles';
import SnippetReviewChineseAudioControls from './SnippetReviewAudioControls';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import FormattedSentenceSnippet from '@/components/custom/SnippetReview/SnippetReviewContent';
import HighlightedText from '@/components/custom/HighlightedText';
import {
  findApproxIndexForSnippet,
  highlightSnippetTextApprox,
} from '@/components/custom/TranscriptItem/TranscriptItemLoopingSentence/highlight-snippet-text-approx';
import {
  ContentTranscriptTypes,
  SentenceMapItemTypes,
  Snippet,
} from '@/app/types/content-types';
import useSnippetLoopEvents from '@/components/custom/TranscriptItem/TranscriptItemLoopingSentence/useSnippetLoopEvents';
import getColorByIndex from '@/utils/get-color-by-index';
import SnippetReviewPinyinHelper from './SnippetReviewPinyinHelper';
import { isTrimmedLang, LanguageEnum } from '@/app/languages';
import {
  SNIPPET_OVERLAY_LINE_CLASS,
  SNIPPET_OVERLAY_MEANING_LINE_CLASS,
} from '@/app/LearningScreen/playbackCaptionSurface';
import { WordTypes } from '@/app/types/word-types';
import {
  HandleDeleteWordDataProviderCallTypes,
  HandleSaveWordCallTypes,
} from '@/app/Providers/FetchDataProvider';
import SnippetReviewBreakdownDefinitions from './SnippetReviewBreakdownDefinitions';
import { useSnippetReviewDataMemoized } from './useSnippetReviewDataMemoized';
import { snippetReviewL3Bridge } from './snippet-review-l3-bridge';
import { indexOfFirstTogglableWordInRange } from './indexOfFirstTogglableWordInRange';
import {
  getButtonMap,
  isGamepadButtonHeld,
} from '@/app/LearningScreen/experimental/gamepadButtonMap';
import {
  clearSnippetReviewVisual,
  getEmptySnippetReviewVisualSnapshot,
  getSnippetReviewVisualSnapshot,
  publishSnippetReviewVisual,
  subscribeSnippetReviewVisual,
  subscribeSnippetReviewVisualNoop,
} from './snippetReviewVisualMirror';
import {
  isDuplicateSavingWord,
  SavingWordSpan,
} from './savingWordSpans';

interface HandleReviewSnippetsFinalArg {
  isRemoveReview?: boolean;
  snippetData: Snippet & Pick<ContentTranscriptTypes, 'vocab'>;
  isSnippetReview?: boolean;
}

interface SnippetReviewProps {
  snippetData: Snippet & Pick<ContentTranscriptTypes, 'vocab'>;
  handleLoopHere: (arg: { time: number; isContracted?: boolean }) => void;
  isVideoPlaying: boolean;
  threeSecondLoopState: number | null;
  handleUpdateSnippetComprehensiveReview: (arg: {
    snippetData: Snippet;
    isRemoveReview?: boolean;
    isSnippetReview?: boolean;
  }) => Promise<void>;
  isReadyForQuickReview: boolean;
  handleBreakdownSentence: (arg: { sentenceId: string }) => Promise<void>;
  isBreakingDownSentenceArrState?: string[];
  currentTime?: number;
  getSentenceDataOfOverlappingWordsDuringSave: (
    time: number,
    highlightedText: string,
  ) => string | null;
  selectedContentTitleState: string;
  sentenceMapMemoized: Record<string, SentenceMapItemTypes>;
  languageSelectedState: LanguageEnum;
  wordsState: WordTypes[];
  handleSaveWord: (params: HandleSaveWordCallTypes) => void;
  handleDeleteWordDataProvider: (
    params: HandleDeleteWordDataProviderCallTypes,
  ) => void;
  variant?: 'default' | 'overlay';
}

const SnippetReview = ({
  snippetData,
  handleLoopHere,
  isVideoPlaying,
  threeSecondLoopState,
  handleUpdateSnippetComprehensiveReview,
  isReadyForQuickReview,
  handleBreakdownSentence,
  isBreakingDownSentenceArrState,
  currentTime,
  getSentenceDataOfOverlappingWordsDuringSave,
  selectedContentTitleState,
  sentenceMapMemoized,
  languageSelectedState,
  wordsState,
  handleSaveWord,
  handleDeleteWordDataProvider,
  variant = 'default',
}: SnippetReviewProps) => {
  const isOverlay = variant === 'overlay';
  const [startIndexKeyState, setStartIndexKeyState] = useState(0);
  const [lengthAdjustmentState, setLengthAdjustmentState] = useState(0);
  const [wordPopUpState, setWordPopUpState] = useState([]);
  const [isLoadingSaveSnippetState, setIsLoadingSaveSnippetState] =
    useState(false);
  const [highlightedTextState, setHighlightedTextState] = useState('');
  const [isLoadingWordState, setIsLoadingWordState] = useState(false);
  const [matchStartWordState, setMatchStartWordState] = useState<null | number>(
    null,
  );
  const [matchWordsHighlghtedState, setMatchWordsHighlghtedState] = useState<number>(0);
  const [savingWordSpans, setSavingWordSpans] = useState<SavingWordSpan[]>([]);
  const savingWordSpansRef = useRef<SavingWordSpan[]>([]);
  const wordSaveCountRef = useRef(0);
  const handleSaveFuncRef = useRef<
    (
      isGoogle: boolean,
      thisWord: string,
      thisWordMeaning?: string,
    ) => Promise<void>
  >(async () => {});
  const mirroredReviewVisual = useSyncExternalStore(
    isOverlay ? subscribeSnippetReviewVisual : subscribeSnippetReviewVisualNoop,
    isOverlay
      ? getSnippetReviewVisualSnapshot
      : getEmptySnippetReviewVisualSnapshot,
    isOverlay
      ? getSnippetReviewVisualSnapshot
      : getEmptySnippetReviewVisualSnapshot,
  );
  const sharedVisual =
    isOverlay && mirroredReviewVisual?.snippetId === snippetData.id
      ? mirroredReviewVisual
      : null;
  const viewStartIndexKey = sharedVisual?.startIndexKey ?? startIndexKeyState;
  const viewLengthAdjustment =
    sharedVisual?.lengthAdjustment ?? lengthAdjustmentState;
  const viewMatchStartWord = sharedVisual?.matchStartWord ?? matchStartWordState;
  const viewMatchWordsHighlighted =
    sharedVisual?.matchWordsHighlighted ?? matchWordsHighlghtedState;
  const viewSavingWordSpans =
    sharedVisual?.savingWordSpans ?? savingWordSpans;
  const viewIsLoadingSave =
    sharedVisual?.isLoadingSave ?? isLoadingSaveSnippetState;
  const thisIsPlaying =
    isVideoPlaying && threeSecondLoopState === snippetData.time;
  const ulRef = useRef<NodeJS.Timeout | null>(null);
  const seededSnippetIdRef = useRef<string | null>(null);
  const vocab = snippetData?.vocab;

  const contractionAmount = snippetData?.isContracted ? 0.75 : 1.5;
  const startTime = snippetData.time - contractionAmount;
  const endTime = snippetData.time + contractionAmount;
  const isChinese = languageSelectedState === LanguageEnum.Chinese;
  const isArabic = languageSelectedState === LanguageEnum.Arabic;
  const snippetText =
    snippetData?.focusedText || snippetData?.suggestedFocusText || '';
  const suggestedFocusStartIndex = findApproxIndexForSnippet(
    snippetData.targetLang,
    snippetText,
  );

  const onMoveLeft = () => {
    const stopUserSpillingOverStartPoint = !(matchStartKey <= 0);
    if (!stopUserSpillingOverStartPoint) return;
    if (!isTrimmedLang(languageSelectedState)) {
      let cursor = matchStartKey - 1;

      while (cursor >= 0 && /\s/.test(snippetData.targetLang[cursor])) {
        cursor -= 1;
      }
      while (cursor >= 0 && !/\s/.test(snippetData.targetLang[cursor])) {
        cursor -= 1;
      }

      const previousWordStart = Math.max(0, cursor + 1);
      const nextStartIndexState = previousWordStart - suggestedFocusStartIndex;
      setStartIndexKeyState(nextStartIndexState);
      return;
    }
    setStartIndexKeyState(startIndexKeyState - 1);
  };

  const onMoveRight = () => {
    const stopUserSpillingOverEndPoint = !(
      matchEndKey >=
      snippetData.targetLang.length - 1
    );
    if (!stopUserSpillingOverEndPoint) return;
    if (!isTrimmedLang(languageSelectedState)) {
      let cursor = matchStartKey + 1;

      while (
        cursor < snippetData.targetLang.length &&
        !/\s/.test(snippetData.targetLang[cursor])
      ) {
        cursor += 1;
      }
      while (
        cursor < snippetData.targetLang.length &&
        /\s/.test(snippetData.targetLang[cursor])
      ) {
        cursor += 1;
      }

      const nextWordStart = Math.min(cursor, snippetData.targetLang.length - 1);
      const nextStartIndexState = nextWordStart - suggestedFocusStartIndex;
      setStartIndexKeyState(nextStartIndexState);
      return;
    }
    setStartIndexKeyState(startIndexKeyState + 1);
  };

  const onExpandLength = () => {
    const stopUserSpillingOverEndPoint = !(
      matchEndKey >=
      snippetData.targetLang.length - 1
    );
    if (!stopUserSpillingOverEndPoint) return;
    if (!isTrimmedLang(languageSelectedState)) {
      let cursor = matchEndKey;

      // Skip spaces before the next word.
      while (
        cursor < snippetData.targetLang.length &&
        /\s/.test(snippetData.targetLang[cursor])
      ) {
        cursor += 1;
      }
      // Walk right through the next word.
      while (
        cursor < snippetData.targetLang.length &&
        !/\s/.test(snippetData.targetLang[cursor])
      ) {
        cursor += 1;
      }

      const delta = cursor - matchEndKey;
      setLengthAdjustmentState(lengthAdjustmentState + delta);
      return;
    }
    setLengthAdjustmentState(lengthAdjustmentState + 1);
  };

  const onContractLength = () => {
    if (matchEndKey - matchStartKey < 1) return;
    if (!isTrimmedLang(languageSelectedState)) {
      let cursor = matchEndKey - 1;

      // Skip spaces at the current end.
      while (
        cursor >= matchStartKey &&
        /\s/.test(snippetData.targetLang[cursor])
      ) {
        cursor -= 1;
      }
      // Walk left through the previous word.
      while (
        cursor >= matchStartKey &&
        !/\s/.test(snippetData.targetLang[cursor])
      ) {
        cursor -= 1;
      }

      const previousWordStart = Math.max(matchStartKey + 1, cursor + 1);
      const delta = previousWordStart - matchEndKey;
      setLengthAdjustmentState(lengthAdjustmentState + delta);
      return;
    }
    setLengthAdjustmentState(lengthAdjustmentState - 1);
  };

  const handlePlaySnippet = () => {
    handleLoopHere({
      time: snippetData.time,
      isContracted: snippetData.isContracted,
    });
  };

  const beginWordSave = () => {
    wordSaveCountRef.current += 1;
    setIsLoadingWordState(true);
  };

  const endWordSave = () => {
    wordSaveCountRef.current = Math.max(0, wordSaveCountRef.current - 1);
    setIsLoadingWordState(wordSaveCountRef.current > 0);
  };

  const handleSaveFunc = async (isGoogle, thisWord, thisWordMeaning) => {
    beginWordSave();
    try {
      const belongingSentenceId = getSentenceDataOfOverlappingWordsDuringSave(
        snippetData.time,
        highlightedTextState,
      );
      if (belongingSentenceId) {
        await handleSaveWord({
          highlightedWord: highlightedTextState || thisWord,
          highlightedWordSentenceId: belongingSentenceId,
          contextSentence: snippetData.targetLang, // maybe these two should match?
          meaning: thisWordMeaning,
          isGoogle,
          originalContext: selectedContentTitleState,
          time: sentenceMapMemoized[belongingSentenceId]?.time,
        });
      } else {
        console.log('## no belonding sentence found');
      }
    } finally {
      setHighlightedTextState('');
      setWordPopUpState([]);
      endWordSave();
    }
  };
  handleSaveFuncRef.current = handleSaveFunc;

  const { textMatch, matchStartKey, matchEndKey } = useMemo(() => {
    return highlightSnippetTextApprox(
      snippetData.targetLang,
      snippetData?.focusedText || snippetData?.suggestedFocusText || '',
      viewIsLoadingSave,
      viewStartIndexKey,
      viewLengthAdjustment,
      suggestedFocusStartIndex,
    );
  }, [
    snippetData,
    viewStartIndexKey,
    viewLengthAdjustment,
    viewIsLoadingSave,
    suggestedFocusStartIndex,
  ]);

  const hasSnippetText = Boolean(textMatch);

  const handleSaveSnippetFlow = async () => {
    if (!textMatch) {
      return;
    }
    try {
      setIsLoadingSaveSnippetState(true);
      await handleUpdateSnippetComprehensiveReview({
        snippetData: {
          ...snippetData,
          isPreSnippet: false,
          focusedText: textMatch,
        },
      });
      setStartIndexKeyState(0);
      setLengthAdjustmentState(0);
    } finally {
      setIsLoadingSaveSnippetState(false);
    }
  };

  useEffect(() => {
    if (isOverlay || !isReadyForQuickReview) return;

    publishSnippetReviewVisual({
      snippetId: snippetData.id,
      startIndexKey: startIndexKeyState,
      lengthAdjustment: lengthAdjustmentState,
      matchStartWord: matchStartWordState,
      matchWordsHighlighted: matchWordsHighlghtedState,
      savingWordSpans,
      isLoadingSave: isLoadingSaveSnippetState,
    });
  }, [
    isOverlay,
    isReadyForQuickReview,
    snippetData.id,
    startIndexKeyState,
    lengthAdjustmentState,
    matchStartWordState,
    matchWordsHighlghtedState,
    savingWordSpans,
    isLoadingSaveSnippetState,
  ]);

  useEffect(() => {
    if (isOverlay || !isReadyForQuickReview) return;

    return () => clearSnippetReviewVisual(snippetData.id);
  }, [isOverlay, isReadyForQuickReview, snippetData.id]);

  useEffect(() => {
    if (isOverlay) return;

    const handleSelectionEnd = () => {
      const selection = window.getSelection();
      const selectedText = selection?.toString().trim();

      const anchorNode = selection?.anchorNode;
      if (!anchorNode || !ulRef.current?.contains(anchorNode)) return;

      // setSentenceHighlightingState(contentItem.id);
      setHighlightedTextState(selectedText || '');
    };

    document.addEventListener('mouseup', handleSelectionEnd);
    document.addEventListener('touchend', handleSelectionEnd);

    return () => {
      document.removeEventListener('mouseup', handleSelectionEnd);
      document.removeEventListener('touchend', handleSelectionEnd);
    };
  }, [isOverlay]);

  useSnippetLoopEvents({
    enabled: isReadyForQuickReview && !isOverlay,
    hasSnippetText,
    matchEndKey,
    matchStartKey,
    targetLangLength: snippetData.targetLang.length,
    onAdjustLength: (delta) =>
      delta > 0 ? onExpandLength() : onContractLength(),
    onShiftStart: (delta) => (delta > 0 ? onMoveRight() : onMoveLeft()),
    onSaveSnippet: handleSaveSnippetFlow,
  });

  // Function to get the second representation for a given index in the matchKey range
  const getSecondForIndex = (index) => {
    if (
      typeof index !== 'number' ||
      typeof matchStartKey !== 'number' ||
      typeof matchEndKey !== 'number' ||
      typeof startTime !== 'number' ||
      typeof endTime !== 'number'
    ) {
      return null;
    }
    if (index < matchStartKey || index > matchEndKey) return null;
    const totalKeys = matchEndKey - matchStartKey;
    const totalTime = endTime - startTime;
    if (totalKeys === 0) return startTime;
    // Spread time evenly across keys
    const t = (index - matchStartKey) / totalKeys;
    return startTime + t * totalTime;
  };

  const {
    wordsFromSentence,
    wordsInSuggestedText,
    targetLangWithVocabStartIndex,
    sentencesToBreakdown,
  } = useSnippetReviewDataMemoized({
    snippetData,
    wordsState,
    matchStartKey,
    matchEndKey,
    isReadyForQuickReview,
    getSecondForIndex,
  });

  const togglableWordDataArrMemo = useMemo(() => {
    const togglableWordDataArr = [];
    const togglableWordDataStartIndexes = [];
    if (isReadyForQuickReview) {
      targetLangWithVocabStartIndex.forEach((item) => {
        if (
          item?.meaning &&
          item.meaning !== 'n/a' &&
          !togglableWordDataStartIndexes.includes(item.startIndex)
        ) {
          togglableWordDataStartIndexes.push(item.startIndex);
          const endIndex = item.index + item.surfaceForm.length - 1;
          togglableWordDataArr.push({
            ...item,
            endIndex,
          });
        }
      });
    }

    return togglableWordDataArr;
  }, [targetLangWithVocabStartIndex]);

  const selectedWordDataMemo = useMemo(() => {
    if (
      matchStartWordState === null ||
      !Array.isArray(togglableWordDataArrMemo) ||
      togglableWordDataArrMemo.length === 0
    ) {
      return {
        slicedWordData: [],
        concatenatedSurfaceForm: '',
      };
    }

    const rawEndWordIndex = matchStartWordState + (matchWordsHighlghtedState ?? 0);
    const startWordIndex = Math.max(
      0,
      Math.min(matchStartWordState, togglableWordDataArrMemo.length - 1),
    );
    const endWordIndex = Math.max(
      0,
      Math.min(rawEndWordIndex, togglableWordDataArrMemo.length - 1),
    );
    const from = Math.min(startWordIndex, endWordIndex);
    const to = Math.max(startWordIndex, endWordIndex);

    const slicedWordData = togglableWordDataArrMemo.slice(from, to + 1);
    const concatenatedSurfaceForm = slicedWordData
      .map((word) => word?.surfaceForm ?? '')
      .join(isTrimmedLang(languageSelectedState) ? '' : ' ');

    return {
      slicedWordData,
      concatenatedSurfaceForm,
    };
  }, [
    languageSelectedState,
    matchStartWordState,
    matchWordsHighlghtedState,
    togglableWordDataArrMemo,
  ]);

  const saveSelectionRef = useRef({
    matchStartWordState,
    matchWordsHighlghtedState,
    togglableWordDataArrMemo,
    selectedWordDataMemo,
  });
  saveSelectionRef.current = {
    matchStartWordState,
    matchWordsHighlghtedState,
    togglableWordDataArrMemo,
    selectedWordDataMemo,
  };

  // While L3 saves words here, it must not also toggle the English line.
  useEffect(() => {
    if (isOverlay || !isReadyForQuickReview) return;
    return snippetReviewL3Bridge.claim();
  }, [isOverlay, isReadyForQuickReview]);

  useEffect(() => {
    if (isOverlay || !isReadyForQuickReview) return;

    const handleSaveGamePad = async () => {
      const selection = saveSelectionRef.current;
      if (selection.matchStartWordState === null) return;
      const matchingWordData =
        selection.togglableWordDataArrMemo?.[selection.matchStartWordState];
      if (!matchingWordData || typeof matchingWordData.index !== 'number') {
        return null;
      }

      const surfaceForm = matchingWordData.surfaceForm;
      const meaning = matchingWordData.meaning;
      const isMultiWordSelection = selection.matchWordsHighlghtedState > 0;
      const highlightedWord = isMultiWordSelection
        ? selection.selectedWordDataMemo.concatenatedSurfaceForm
        : surfaceForm;
      const rawEndWordIndex =
        selection.matchStartWordState + (selection.matchWordsHighlghtedState ?? 0);
      const endWordIndex = Math.max(
        0,
        Math.min(
          rawEndWordIndex,
          selection.togglableWordDataArrMemo.length - 1,
        ),
      );
      const endWord = selection.togglableWordDataArrMemo[endWordIndex];
      const endIndex =
        typeof endWord?.endIndex === 'number'
          ? endWord.endIndex
          : matchingWordData.index;
      const nextSpan: SavingWordSpan = {
        start: Math.min(matchingWordData.index, endIndex),
        end: Math.max(matchingWordData.index, endIndex),
        text: highlightedWord ?? '',
      };

      if (isDuplicateSavingWord(savingWordSpansRef.current, nextSpan)) {
        return;
      }

      savingWordSpansRef.current = [...savingWordSpansRef.current, nextSpan];
      setSavingWordSpans(savingWordSpansRef.current);
      try {
        console.log('## handleSaveGamePad args', {
          isGoogle: isMultiWordSelection,
          highlightedWord,
          meaning: isMultiWordSelection ? undefined : meaning,
        });
        await handleSaveFuncRef.current(
          isMultiWordSelection,
          nextSpan.text,
          isMultiWordSelection ? undefined : meaning,
        );
      } catch {
      } finally {
        savingWordSpansRef.current = savingWordSpansRef.current.filter(
          (span) => span !== nextSpan,
        );
        setSavingWordSpans(savingWordSpansRef.current);
      }
    };
    const handleMoveWordBackward = () => {
      if (matchStartWordState === null) return;
      setMatchStartWordState(Math.max(0, matchStartWordState - 1));
    };
    const handleMoveWordForward = () => {
      if (matchStartWordState === null) return;
      setMatchStartWordState(
        Math.min(togglableWordDataArrMemo.length - 1, matchStartWordState + 1),
      );
    };
    const handleDpadHatRightPressed = () => {
      const gamepads = navigator.getGamepads();
      const gamepad = Array.from(gamepads).find((gp) => gp !== null);
      const map = gamepad ? getButtonMap(gamepad) : null;

      if (
        matchStartWordState !== null &&
        map &&
        gamepad &&
        isGamepadButtonHeld(gamepad.buttons, map.L2_BTN)
      ) {
        const canIncrement = matchStartWordState + 1 <= togglableWordDataArrMemo.length - 1;

        if (canIncrement) {
          setMatchWordsHighlghtedState(matchWordsHighlghtedState + 1);
        }
      } else {
        handleMoveWordForward();
      }
    };
    const handleDpadHatLeftPressed = () => {
      const gamepads = navigator.getGamepads();
      const gamepad = Array.from(gamepads).find((gp) => gp !== null);
      const map = gamepad ? getButtonMap(gamepad) : null;

      if (
        matchStartWordState !== null &&
        map &&
        gamepad &&
        isGamepadButtonHeld(gamepad.buttons, map.L2_BTN)
      ) {
        const canDecrement = matchWordsHighlghtedState !== 0;

        if (canDecrement) {
          setMatchWordsHighlghtedState(matchWordsHighlghtedState - 1);
        }
      } else {
        handleMoveWordBackward();
      }
    };

    const handleGamepadPress = () => {
      const gamepads = navigator.getGamepads();
      // Find the first connected gamepad
      const gamepad = Array.from(gamepads).find((gp) => gp !== null);

      if (!gamepad) {
        return;
      }

      const map = getButtonMap(gamepad);

      // B without L2 held — avoids overlapping combo behavior with other handlers
      if (
        gamepad.buttons[map.B_BTN]?.pressed &&
        !isGamepadButtonHeld(gamepad.buttons, map.L2_BTN)
      ) {
        handlePlaySnippet();
      }
      if (
        gamepad.buttons[map.R1_BTN]?.pressed &&
        matchStartWordState !== null
      ) {
        handleMoveWordForward();
      }

      // R2 with L1 is the sentence-snippet hold, not "previous word".
      if (
        isGamepadButtonHeld(gamepad.buttons, map.R2_BTN) &&
        !gamepad.buttons[map.L1_BTN]?.pressed &&
        matchStartWordState !== null
      ) {
        handleMoveWordBackward();
      }

      if (isGamepadButtonHeld(gamepad.buttons, map.L_STICK_CLICK_BTN)) {
        handleSaveGamePad();
        return;
      }
    };

    window.addEventListener('dpad-hat-left-pressed', handleDpadHatLeftPressed);
    window.addEventListener('dpad-hat-right-pressed', handleDpadHatRightPressed);
    const intervalId = setInterval(handleGamepadPress, 100);

    return () => {
      window.removeEventListener(
        'dpad-hat-left-pressed',
        handleDpadHatLeftPressed,
      );
      window.removeEventListener(
        'dpad-hat-right-pressed',
        handleDpadHatRightPressed,
      );
      clearInterval(intervalId);
    };
  }, [
    matchWordsHighlghtedState,
    togglableWordDataArrMemo.length,
    matchStartWordState,
    isReadyForQuickReview,
    thisIsPlaying,
    snippetData.time,
    snippetData.isContracted,
    isOverlay,
  ]);

  useEffect(() => {
    if (togglableWordDataArrMemo.length === 0) return;

    const snippetChanged = seededSnippetIdRef.current !== snippetData.id;
    if (!snippetChanged && matchStartWordState !== null) return;

    seededSnippetIdRef.current = snippetData.id;
    if (snippetChanged && matchStartWordState !== null) {
      setMatchWordsHighlghtedState(0);
    }
    setMatchStartWordState(
      indexOfFirstTogglableWordInRange(
        togglableWordDataArrMemo,
        matchStartKey,
        matchEndKey,
      ),
    );
  }, [
    matchEndKey,
    matchStartKey,
    matchStartWordState,
    snippetData.id,
    togglableWordDataArrMemo,
  ]);

  useEffect(() => {
    setMatchWordsHighlghtedState(0);
  }, [matchStartWordState]);

  const overlayMeanings = useMemo(() => {
    if (!isOverlay) return [];

    const meanings: string[] = [];
    const seen = new Set<string>();
    const pushMeaning = (value?: string) => {
      const meaning = value?.trim();
      if (!meaning || meaning === 'n/a' || seen.has(meaning)) return;
      seen.add(meaning);
      meanings.push(meaning);
    };

    const windowStart = snippetData.time - contractionAmount;
    const windowEnd = snippetData.time + contractionAmount;
    Object.values(sentenceMapMemoized).forEach((sentence) => {
      const sentenceEnd = sentence.nextSentence ?? Number.POSITIVE_INFINITY;
      const overlaps = sentence.time < windowEnd && sentenceEnd > windowStart;
      if (overlaps) pushMeaning(sentence.meaning);
    });

    return meanings;
  }, [isOverlay, snippetData, sentenceMapMemoized, contractionAmount]);

  const pinyinStart = Math.max(0, matchStartKey - 5);

  const slicedSnippetSegment = targetLangWithVocabStartIndex.slice(
    pinyinStart,
    Math.min(targetLangWithVocabStartIndex.length, matchEndKey + 6),
  );
  const showTransliteration = isChinese || isArabic;

  const handleReviewSnippetsFinal = async (
    arg: HandleReviewSnippetsFinalArg,
  ): Promise<void> => {
    const isRemoveReview = arg?.isRemoveReview;
    await handleUpdateSnippetComprehensiveReview({
      snippetData: arg.snippetData,
      isRemoveReview: isRemoveReview && !(wordsInSuggestedText?.length > 0),
      isSnippetReview: true,
    });
  };

  return (
    <div
      className={
        isOverlay
          ? 'relative w-max max-w-full text-sm leading-snug text-foreground'
          : 'relative max-w-full min-w-0'
      }
      data-testid={
        isOverlay
          ? `snippet-review-overlay-${snippetData.id}`
          : `snippet-review-item-${snippetData.id}`
      }
    >
      {viewIsLoadingSave && (
        <div className='absolute right-1/2 top-3/10'>
          <LoadingSpinner />
        </div>
      )}
      <div className={isOverlay ? '' : 'rounded border py-2 px-1'}>
        <div
          className={
            isOverlay ? 'flex w-max max-w-full' : 'mb-2 flex min-w-0 gap-1'
          }
        >
          {isOverlay ? null : (
            <SnippetReviewChineseAudioControls
              thisIsPlaying={thisIsPlaying}
              handlePlaySnippet={handlePlaySnippet}
              isPreSnippet={snippetData?.isPreSnippet}
              sentencesToBreakdown={sentencesToBreakdown}
              isBreakingDownSentenceArrState={isBreakingDownSentenceArrState}
              handleBreakdownSentence={handleBreakdownSentence}
            />
          )}
          <div
            className={
              isOverlay
                ? 'flex max-w-full flex-col items-center gap-0.5 text-center'
                : 'min-w-0 flex-1 text-center'
            }
          >
            <div
              className={
                isOverlay ? SNIPPET_OVERLAY_LINE_CLASS : 'min-w-0 max-w-full'
              }
              data-testid={isOverlay ? 'snippet-overlay-line' : undefined}
            >
              <FormattedSentenceSnippet
                ref={ulRef}
                targetLangformatted={targetLangWithVocabStartIndex}
                wordPopUpState={wordPopUpState}
                setWordPopUpState={setWordPopUpState}
                handleDeleteWordDataProvider={handleDeleteWordDataProvider}
                wordsFromSentence={wordsFromSentence}
                languageSelectedState={languageSelectedState}
                matchStartKey={matchStartKey}
                matchEndKey={matchEndKey}
                handleSaveFunc={handleSaveFunc}
                currentTime={currentTime}
                snippetStartTime={startTime}
                snippetEndTime={endTime}
                isReadyForQuickReview={isReadyForQuickReview}
                matchStartWordState={viewMatchStartWord}
                setMatchStartWordState={setMatchStartWordState}
                togglableWordDataArrMemo={togglableWordDataArrMemo}
                savingWordSpans={viewSavingWordSpans}
                matchWordsHighlghtedState={viewMatchWordsHighlighted}
              />
            </div>
            {showTransliteration && (
              <SnippetReviewPinyinHelper
                slicedSnippetSegment={slicedSnippetSegment}
                getColorByIndex={getColorByIndex}
                matchStartKey={matchStartKey}
                matchEndKey={matchEndKey}
                pinyinStart={pinyinStart}
                languageSelectedState={languageSelectedState}
                togglableWordDataArrMemo={togglableWordDataArrMemo}
                matchStartWordState={viewMatchStartWord}
                matchWordsHighlghtedState={viewMatchWordsHighlighted}
                className={isOverlay ? SNIPPET_OVERLAY_LINE_CLASS : undefined}
              />
            )}

            <SnippetReviewBreakdownDefinitions
              slicedSnippetSegment={slicedSnippetSegment}
              getColorByIndex={getColorByIndex}
              matchStartKey={matchStartKey}
              matchEndKey={matchEndKey}
              pinyinStart={pinyinStart}
              vocab={vocab}
              togglableWordDataArrMemo={togglableWordDataArrMemo}
              matchStartWordState={viewMatchStartWord}
              matchWordsHighlghtedState={viewMatchWordsHighlighted}
              className={isOverlay ? SNIPPET_OVERLAY_LINE_CLASS : undefined}
            />
            {isOverlay && overlayMeanings.length > 0 && (
              <p
                data-testid='snippet-review-overlay-meaning'
                className={SNIPPET_OVERLAY_MEANING_LINE_CLASS}
              >
                {overlayMeanings.join(' ')}
              </p>
            )}
            {!isOverlay && highlightedTextState && (
              <HighlightedText
                isLoadingState={
                  isLoadingWordState || isLoadingSaveSnippetState
                }
                handleSaveFunc={handleSaveFunc}
                highlightedTextState={highlightedTextState}
              />
            )}
          </div>
        </div>
        {isOverlay ? null : (
          <ReviewSRSToggles
            isSnippet
            contentItem={snippetData}
            handleReviewFunc={handleReviewSnippetsFinal}
            isReadyForQuickReview={isReadyForQuickReview}
          />
        )}
      </div>
    </div>
  );
};

export default SnippetReview;
