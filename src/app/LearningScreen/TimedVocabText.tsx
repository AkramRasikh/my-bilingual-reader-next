'use client';

import {
  RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  findActiveWordIndex,
  findAnchorWordIndex,
  matchEnglishWords,
  splitTextByWords,
} from './utils/precise-timing';

type TimedVocabWord = {
  surfaceForm?: string;
  time?: number;
  endTime?: number;
};

/**
 * Index of the word being spoken, sampled every frame while the media plays
 * (and on seek), using each word's absolute time/endTime. State changes only
 * when the active word changes.
 */
export const useActiveTimedWord = (
  mediaRef: RefObject<HTMLVideoElement | HTMLAudioElement | null> | undefined,
  words: TimedVocabWord[],
  pick: (words: TimedVocabWord[], time: number) => number = findActiveWordIndex,
) => {
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    const media = mediaRef?.current;
    if (!media) return;
    let frame = 0;
    const sample = () =>
      setActiveIndex(pick(words, media.currentTime));
    const loop = () => {
      sample();
      if (!media.paused) frame = requestAnimationFrame(loop);
    };
    const start = () => {
      cancelAnimationFrame(frame);
      loop();
    };
    media.addEventListener('play', start);
    media.addEventListener('seeked', sample);
    media.addEventListener('pause', sample);
    start();
    return () => {
      cancelAnimationFrame(frame);
      media.removeEventListener('play', start);
      media.removeEventListener('seeked', sample);
      media.removeEventListener('pause', sample);
    };
  }, [mediaRef, words, pick]);

  return activeIndex;
};

const TimedVocabText = ({
  text,
  words,
  mediaRef,
  testId,
}: {
  text: string;
  words: TimedVocabWord[];
  mediaRef?: RefObject<HTMLVideoElement | HTMLAudioElement | null>;
  testId: string;
}) => {
  const runs = useMemo(() => splitTextByWords(text, words), [text, words]);
  const activeIndex = useActiveTimedWord(mediaRef, words);

  return (
    <>
      {runs.map((run, index) => {
        const isActive = run.wordIndex !== null && run.wordIndex === activeIndex;
        return (
          <span
            key={`${index}-${run.text}`}
            data-testid={
              run.wordIndex !== null ? `${testId}-word-${run.wordIndex}` : undefined
            }
            data-active={isActive ? 'on' : undefined}
            className={
              isActive
                ? 'rounded bg-sky-400/45 transition-colors duration-75'
                : 'transition-colors duration-75'
            }
          >
            {run.text}
          </span>
        );
      })}
    </>
  );
};

const HINT_FONT_PX = 12;
const HINT_MIN_FONT_PX = 9;

/**
 * Brick word hint: the sentence translation spaced evenly across the caption
 * width (it never widens the caption). The layout is fixed for the sentence:
 * the spoken word's matching English only changes colour, nothing moves.
 */
export const WordHintRow = ({
  words,
  translation,
  mediaRef,
  testId,
}: {
  words: (TimedVocabWord & { meaning?: string })[];
  text: string;
  translation?: string;
  mediaRef?: RefObject<HTMLVideoElement | HTMLAudioElement | null>;
  testId: string;
}) => {
  const anchor = useActiveTimedWord(mediaRef, words, findAnchorWordIndex);
  const rowRef = useRef<HTMLParagraphElement>(null);
  const english = translation?.trim() ?? '';
  const tokens = useMemo(
    () =>
      [...english.matchAll(/\S+/g)].map((found) => ({
        text: found[0],
        start: found.index!,
        end: found.index! + found[0].length,
      })),
    [english],
  );

  // Fit per sentence and caption width (the English line toggling changes
  // it): shrink the text to the width (to a minimum); past that the row
  // wraps. Highlights never re-fit, so nothing moves while words play.
  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    let width = -1;
    const fit = () => {
      if (row.clientWidth === width) return;
      width = row.clientWidth;
      row.style.fontSize = `${HINT_FONT_PX}px`;
      row.style.flexWrap = 'nowrap';
      let size = HINT_FONT_PX;
      while (row.scrollWidth > row.clientWidth && size > HINT_MIN_FONT_PX) {
        size = Math.max(HINT_MIN_FONT_PX, size - 0.5);
        row.style.fontSize = `${size}px`;
      }
      if (row.scrollWidth > row.clientWidth) row.style.flexWrap = 'wrap';
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(row);
    return () => observer.disconnect();
  }, [english]);

  if (tokens.length === 0) return null;

  const rawMeaning = anchor < 0 ? '' : (words[anchor]?.meaning?.trim() ?? '');
  const matched =
    rawMeaning && rawMeaning.toLowerCase() !== 'n/a'
      ? matchEnglishWords(english, rawMeaning)
      : [];

  return (
    // w-0 + min-w-full: fills the caption's width without widening it.
    <p
      ref={rowRef}
      data-testid={testId}
      className='mt-0.5 flex w-0 min-w-full items-baseline justify-evenly gap-x-1 leading-tight'
    >
      {tokens.map((token, index) => {
        const current = matched.some(
          (word) => word.start >= token.start && word.end <= token.end,
        );
        return (
          <span
            key={index}
            data-current={current ? 'on' : undefined}
            className={`whitespace-nowrap rounded-sm ${current ? 'bg-sky-400/45' : 'bg-transparent opacity-75'}`}
          >
            {token.text}
          </span>
        );
      })}
    </p>
  );
};

export default TimedVocabText;
