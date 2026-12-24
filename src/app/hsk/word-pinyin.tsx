import type { ReactNode } from "react";
import { pinyin } from "pinyin-pro";
import { isHskLevelHidden } from "./hidden-hsk-levels";

/**
 * Pinyin for each word of a sentence; '' for hidden HSK levels and words
 * without Chinese. Read across all the words so context decides the reading.
 */
export function pinyinByWord(
  words: { surfaceForm?: string; hskLevel?: number | null }[],
  hiddenLevels: number[],
): string[] {
  const wordOfChar = words.flatMap((word, index) =>
    Array.from({ length: word.surfaceForm?.length ?? 0 }, () => index),
  );
  const syllables: string[][] = words.map(() => []);
  let offset = 0;
  for (const char of pinyin(
    words.map((word) => word.surfaceForm ?? "").join(""),
    { toneType: "symbol", type: "all" },
  )) {
    if (char.isZh) syllables[wordOfChar[offset]].push(char.pinyin);
    offset += char.origin.length;
  }
  return words.map((word, index) =>
    isHskLevelHidden(hiddenLevels, word.hskLevel)
      ? ""
      : syllables[index].join("\u2009"),
  );
}

/** A word with its pinyin centred underneath; only wide pinyin adds space.
 * Hidden pinyin ('') keeps the wrapper, so revealing it doesn't remount the word. */
export function WordWithPinyin({
  reading,
  color,
  children,
}: {
  reading?: string;
  color: string;
  children: ReactNode;
}) {
  if (reading === undefined) return children;
  return (
    <span className="flex flex-col items-center">
      {children}
      {reading ? (
        <span
          data-testid="word-pinyin"
          className="px-0.5 text-[0.625em] leading-tight whitespace-nowrap select-none"
          style={{ color }}
        >
          {reading}
        </span>
      ) : null}
    </span>
  );
}
