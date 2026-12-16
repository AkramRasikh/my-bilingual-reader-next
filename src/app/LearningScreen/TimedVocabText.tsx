'use client';

import { RefObject, useEffect, useMemo, useState } from 'react';
import {
  findActiveWordIndex,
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
) => {
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    const media = mediaRef?.current;
    if (!media) return;
    let frame = 0;
    const sample = () =>
      setActiveIndex(findActiveWordIndex(words, media.currentTime));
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
  }, [mediaRef, words]);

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

export default TimedVocabText;
