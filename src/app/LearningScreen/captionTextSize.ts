import { useState } from 'react';

export const CAPTION_TEXT_SIZE_KEY = 'caption-text-size';
const DEFAULT_PERCENT = 125;
const MIN_PERCENT = 75;
const MAX_PERCENT = 300;
const STEP = 25;

const clamp = (percent: number) =>
  Math.min(MAX_PERCENT, Math.max(MIN_PERCENT, percent));

/** Caption text size in percent, remembered between sessions. */
export function useCaptionTextSize() {
  const [percent, setPercent] = useState(() => {
    if (typeof window === 'undefined') return DEFAULT_PERCENT;
    const saved = Number(localStorage.getItem(CAPTION_TEXT_SIZE_KEY));
    return saved ? clamp(saved) : DEFAULT_PERCENT;
  });

  const step = (direction: 1 | -1) => {
    const next = clamp(percent + direction * STEP);
    localStorage.setItem(CAPTION_TEXT_SIZE_KEY, String(next));
    setPercent(next);
  };

  return {
    percent,
    step,
    canGrow: percent < MAX_PERCENT,
    canShrink: percent > MIN_PERCENT,
  };
}
