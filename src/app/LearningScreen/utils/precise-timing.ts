/**
 * Exact (fractional) timing for transcripts whose lines carry an explicit
 * `endTime`, such as aligned Chinese YouTube transcripts.
 *
 * Legacy transcripts have whole-second starts and no ends; they keep using the
 * whole-second `secondsState` lookup. A transcript opts in to exact timing by
 * giving its lines an `endTime`.
 */

type TimedLine = { id: string; time: number; endTime?: number };
type TimedWord = { time?: number; endTime?: number };

export const hasPreciseTiming = (content: TimedLine[] | undefined) =>
  Boolean(content?.some((line) => typeof line.endTime === 'number'));

/** The line's end: its own endTime, else the next line's start. */
const lineEnd = (content: TimedLine[], index: number) =>
  content[index].endTime ?? content[index + 1]?.time ?? Infinity;

/**
 * Index of the last line that has started at `time` (binary search; content
 * is sorted by start). -1 before the first line.
 */
export const findLastStartedIndex = (content: TimedLine[], time: number) => {
  let low = 0;
  let high = content.length - 1;
  let found = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (content[mid].time <= time) {
      found = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return found;
};

/**
 * The id of the line spoken at `time`, or '' in a silence gap
 * (start <= time < end).
 */
export const findActiveLineId = (content: TimedLine[], time: number) => {
  const index = findLastStartedIndex(content, time);
  if (index < 0) return '';
  return time < lineEnd(content, index) ? content[index].id : '';
};

/**
 * The id of the line navigation should treat as current: the active line, or
 * in a gap the line that just ended, so next/previous/replay still work.
 */
export const findAnchorLineId = (content: TimedLine[], time: number) => {
  const index = findLastStartedIndex(content, time);
  return index < 0 ? (content[0]?.id ?? '') : content[index].id;
};

/** Index of the word spoken at `time` by its absolute interval, or -1. */
export const findActiveWordIndex = (words: TimedWord[], time: number) =>
  words.findIndex(
    (word) =>
      typeof word.time === 'number' &&
      typeof word.endTime === 'number' &&
      word.time <= time &&
      time < word.endTime,
  );

export const hasTimedWords = (words: TimedWord[] | undefined) =>
  Boolean(
    words?.some(
      (word) =>
        typeof word.time === 'number' && typeof word.endTime === 'number',
    ),
  );

/**
 * Splits `text` into runs, one per word located in order, so each word can be
 * styled; text between or around words is kept as plain runs.
 */
export const splitTextByWords = (
  text: string,
  words: { surfaceForm?: string }[],
) => {
  const runs: { text: string; wordIndex: number | null }[] = [];
  let cursor = 0;
  words.forEach((word, wordIndex) => {
    const surface = word.surfaceForm?.trim();
    if (!surface) return;
    const at = text.indexOf(surface, cursor);
    if (at < 0) return;
    if (at > cursor) runs.push({ text: text.slice(cursor, at), wordIndex: null });
    runs.push({ text: surface, wordIndex });
    cursor = at + surface.length;
  });
  if (cursor < text.length) runs.push({ text: text.slice(cursor), wordIndex: null });
  return runs;
};

/**
 * For a line with word timings, the character range of the words wholly
 * inside [windowStart, windowEnd]: `{ exactFocus }`, null when none is. Lines
 * without word timings return {} (the percentage guess still applies).
 */
export const getExactWindowFocus = (
  line: { targetLang: string; vocab?: (TimedWord & { surfaceForm?: string })[] },
  windowStart: number,
  windowEnd: number,
): { exactFocus?: { startIndex: number; endIndex: number } | null } => {
  if (!hasTimedWords(line.vocab)) return {};
  const words = line.vocab ?? [];
  let cursor = 0;
  let startIndex = -1;
  let endIndex = -1;
  for (const run of splitTextByWords(line.targetLang, words)) {
    const runStart = cursor;
    cursor += run.text.length;
    if (run.wordIndex === null) continue;
    const word = words[run.wordIndex];
    const inside =
      typeof word.time === 'number' &&
      typeof word.endTime === 'number' &&
      word.time >= windowStart &&
      word.endTime <= windowEnd;
    if (!inside) continue;
    if (startIndex === -1) startIndex = runStart;
    endIndex = cursor;
  }
  return {
    exactFocus: startIndex === -1 ? null : { startIndex, endIndex },
  };
};

/**
 * Index of the word last started at `time` (so a pause between words keeps
 * the previous word), 0 before the first word, -1 when no word is timed.
 */
export const findAnchorWordIndex = (words: TimedWord[], time: number) => {
  let anchor = -1;
  words.forEach((word, index) => {
    if (typeof word.time !== 'number') return;
    if (anchor === -1 || word.time <= time) anchor = index;
  });
  return anchor;
};

const HINT_STOPWORDS = new Set(
  'a an the to of and or is are am be as in on at for with by it this that sth sb someone something particle'.split(' '),
);

/**
 * The translation words that match a word's English meaning, as character
 * ranges. A word matches a meaning word when they are equal, or when the
 * shorter (4+ letters) starts the longer: "think" matches "thinking", not
 * "thing".
 */
export const matchEnglishWords = (translation: string, meaning: string) => {
  const keys = (meaning.replace(/\([^)]*\)/g, ' ').toLowerCase().match(/[a-z']+/g) ?? [])
    .filter((key) => !HINT_STOPWORDS.has(key));
  const matches = (token: string) =>
    keys.some((key) => {
      if (token === key) return true;
      const [short, long] = token.length < key.length ? [token, key] : [key, token];
      return short.length >= 4 && long.startsWith(short);
    });
  return [...translation.matchAll(/[A-Za-z']+/g)]
    .filter((found) => matches(found[0].toLowerCase()))
    .map((found) => ({ start: found.index!, end: found.index! + found[0].length }));
};
