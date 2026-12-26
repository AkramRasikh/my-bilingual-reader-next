import type { ContentTranscriptTypes, Vocab } from '@/app/types/content-types';
import { chinese, french } from '@/app/languages';

/** Languages the precise uploader can align and analyse. */
export const preciseLanguages = [chinese, french] as const;
export type PreciseLanguage = (typeof preciseLanguages)[number];
export const isPreciseLanguage = (
  language: unknown,
): language is PreciseLanguage =>
  preciseLanguages.includes(language as PreciseLanguage);
// Spaced languages keep single spaces between words. Each cue then ends in one
// space, so cues join into readable text, and rows may leave spaces uncovered.
const spaced = (language: PreciseLanguage) => language !== chinese;
// Characters per batch: Chinese packs far more into each character than French.
const batchSize = {
  [chinese]: { max: 220, soft: 130 },
  [french]: { max: 500, soft: 300 },
};

export type Cue = {
  id: string;
  rawText: string;
  text: string;
  start: number;
  rawOffsets: number[];
  a: number;
  b: number;
};
export type Token = {
  start: number;
  end: number;
  a: number;
  b: number;
  uncertain: boolean;
};
type Span = { start: number; end: number };
export type Word = Span & Vocab;
export type Analysis = Span &
  Omit<ContentTranscriptTypes, 'id' | 'time' | 'vocab'> & { vocab: Word[] };
export type DraftRow = Analysis & {
  id: string;
  time: number;
  endTime: number;
  review?: string;
  manual?: boolean;
};
export type Batch = {
  cues: Cue[];
  tokens?: Token[];
  error?: string;
  rows?: DraftRow[];
};
const chars = Array.from;
// Review note of rows made straight from the subtitles.
const notAnalysed = 'Source cue';
function milliseconds(stamp: string) {
  const [h, m, s, ms] = stamp.split(/[:,.]/).map(Number);
  return ((h * 60 + m) * 60 + s) * 1000 + ms;
}

export function parseCues(
  raw: string,
  convert: (s: string) => string = (s) => s,
  language: PreciseLanguage = chinese,
) {
  const keepSpaces = spaced(language);
  const normalize = (s: string) =>
    keepSpaces
      ? convert(s).replace(/\s+/gu, ' ').replace(/^ /, '')
      : convert(s).replace(/\s/gu, '');
  let start = 0;
  const cues: Cue[] = [];
  for (const block of raw
    .replace(/\r/g, '')
    .trim()
    .split(/\n(?:[ \t]*\n)+/)) {
    const [id, line, ...lines] = block.split('\n');
    const stamps = line?.match(/\d+:\d\d:\d\d[,.]\d{3}/g);
    if (!stamps || stamps.length !== 2) throw Error('Malformed SRT cue ' + id);
    const [a, b] = stamps.map(milliseconds);
    const rawText = lines.join('\n');
    const text = keepSpaces
      ? normalize(rawText).trimEnd() + ' '
      : normalize(rawText);
    if (!text.trim()) continue;
    if (b <= a || a < (cues.at(-1)?.a ?? 0))
      throw Error('Invalid SRT timing ' + id);
    // Prefix lengths retain source offsets through whitespace and phrase conversion.
    const rawOffsets = [0];
    let prefix = '';
    for (const c of rawText) {
      prefix += c;
      rawOffsets.push(chars(normalize(prefix)).length);
    }
    cues.push({ id, rawText, text, start, rawOffsets, a, b });
    start += chars(text).length;
  }
  if (!cues.length) throw Error('No subtitle cues');
  return cues;
}

export function windows(
  cues: Cue[],
  language: PreciseLanguage = chinese,
): Batch[] {
  const { max, soft } = batchSize[language];
  const batches: Batch[] = [];
  let group: Cue[] = [];
  for (const cue of cues) {
    const prev = group.at(-1);
    if (
      prev &&
      (cue.a - prev.b >= 1200 ||
        cue.b - group[0].a > 45000 ||
        cue.start + chars(cue.text).length - group[0].start > max ||
        (cue.start - group[0].start > soft &&
          (cue.a - prev.b >= 300 || /[。？！.?!…]\s*$/u.test(prev.text))))
    ) {
      batches.push({ cues: group });
      group = [];
    }
    group.push(cue);
  }
  if (group.length) batches.push({ cues: group });
  return batches;
}

export function requestFor(
  b: Batch,
  before = '',
  after = '',
  language: PreciseLanguage = chinese,
) {
  const offset = b.cues[0].start;
  const pauses: { at: number; ms: number }[] = [];
  let last: Token | undefined;
  for (const token of b.tokens ?? []) {
    if (token.uncertain) {
      last = undefined;
      continue;
    }
    if (last && last.end === token.start && token.a - last.b >= 80)
      pauses.push({ at: offset + token.start, ms: token.a - last.b });
    last = token;
  }
  return {
    language,
    before,
    after,
    pauses,
    cues: b.cues.map(({ id, start, text, rawText, a }, i) => ({
      id,
      start,
      text,
      pauseBeforeMs: i ? a - b.cues[i - 1].b : 0,
      display: rawText,
    })),
  };
}

export function assemble(
  batch: Batch,
  analysis?: Analysis[],
  reason = notAnalysed,
  manual?: Analysis[],
): DraftRow[] {
  const { cues, tokens = [] } = batch;
  const offset = cues[0].start;
  const source = chars(cues.map((c) => c.text).join(''));
  const slice = (s: Span) =>
    source.slice(s.start - offset, s.end - offset).join('');
  // Only whitespace may sit between rows, as between words in spaced languages.
  const blank = (start: number, end: number) =>
    start <= end && !slice({ start, end }).trim();
  const trimmedEnd = (c: Cue) => c.start + chars(c.text.trimEnd()).length;
  const rows: Analysis[] =
    manual ??
    analysis ??
    cues.map((c) => ({
      start: c.start,
      end: trimmedEnd(c),
      targetLang: c.text.trimEnd(),
      baseLang: '',
      vocab: [],
    }));
  let cursor = offset;
  const starts = new Map<number, number>(),
    ends = new Map<number, number>();
  for (const t of tokens) {
    if (t.uncertain || t.a >= t.b) continue;
    starts.set(t.start + offset, t.a);
    ends.set(t.end + offset, t.b);
  }
  const edges = new Map<string, { ms: number; estimated: boolean }>();
  // Project each cue independently, never interpolate through silence.
  for (const c of cues) {
    const stop = c.start + chars(c.text).length;
    let left = c.start,
      ms = c.a;
    const anchors = [{ pos: left, ms }];
    for (let pos = left; pos <= stop; pos++) {
      for (const [side, value] of [
        ['end', ends.get(pos)],
        ['start', starts.get(pos)],
      ] as const) {
        if (
          (side === 'end' && pos === c.start) ||
          (side === 'start' && pos === stop)
        )
          continue;
        if (
          value === undefined ||
          value < ms + (pos - left) ||
          value > c.b - (stop - pos)
        )
          continue;
        edges.set(side + pos, { ms: value, estimated: false });
        left = pos;
        ms = value;
        anchors.push({ pos, ms });
      }
    }
    anchors.push({ pos: stop, ms: c.b });
    for (let i = 1; i < anchors.length; i++) {
      const a = anchors[i - 1],
        b = anchors[i];
      for (let pos = a.pos; pos <= b.pos; pos++) {
        const value = Math.round(
          a.ms + ((b.ms - a.ms) * (pos - a.pos)) / Math.max(1, b.pos - a.pos),
        );
        for (const side of ['start', 'end']) {
          if (
            (side === 'end' && pos === c.start) ||
            (side === 'start' && pos === stop)
          )
            continue;
          if (!edges.has(side + pos))
            edges.set(side + pos, { ms: value, estimated: true });
        }
      }
    }
  }
  const result = rows.map((row) => {
    if (
      !blank(cursor, row.start) ||
      !Number.isInteger(row.end) ||
      row.end <= cursor ||
      row.end > offset + source.length ||
      slice(row) !== row.targetLang
    )
      throw Error('Invalid source spans');
    cursor = row.end;
    const first = cues.find((c) => c.start === row.start);
    const last = cues.find(
      (c) =>
        trimmedEnd(c) === row.end || c.start + chars(c.text).length === row.end,
    );
    const a = first?.a ?? edges.get('start' + row.start)!.ms;
    const b = last?.b ?? edges.get('end' + row.end)!.ms;
    if (a >= b) throw Error('Invalid utterance timing');
    let previous = row.start;
    const vocab = row.vocab.map((w) => {
      if (
        !Number.isInteger(w.start) ||
        !Number.isInteger(w.end) ||
        w.start < previous ||
        w.end <= w.start ||
        w.end > row.end ||
        slice(w) !== w.surfaceForm ||
        /[^\p{P}\s]/u.test(slice({ start: previous, end: w.start }))
      )
        throw Error('Invalid vocabulary spans');
      previous = w.end;
      const x = edges.get('start' + w.start)!,
        y = edges.get('end' + w.end)!;
      const { start, end, surfaceForm, meaning, transliteration } = w;
      const word = { start, end, surfaceForm, meaning, transliteration };
      return x.ms >= a && y.ms <= b && x.ms < y.ms
        ? {
            ...word,
            time: x.ms / 1000,
            endTime: y.ms / 1000,
            startEstimated: x.estimated,
            endEstimated: y.estimated,
          }
        : word;
    });
    if (
      analysis &&
      /[^\p{P}\s]/u.test(slice({ start: previous, end: row.end }))
    )
      throw Error('Incomplete vocabulary');
    const id =
      batch.rows?.find((r) => r.start === row.start && r.end === row.end)?.id ??
      crypto.randomUUID();
    return {
      ...row,
      id,
      time: a / 1000,
      endTime: b / 1000,
      vocab,
      ...(!analysis ? { review: reason } : {}),
    };
  });
  if (!blank(cursor, offset + source.length))
    throw Error('Incomplete transcript');
  return result;
}

export function publish(rows: DraftRow[]): ContentTranscriptTypes[] {
  return rows.map(({ start, end, review, manual, vocab, ...row }) => ({
    ...row,
    ...(vocab.length
      ? { vocab: vocab.map(({ start, end, ...word }) => word) }
      : {}),
  }));
}
/** Without English a line is no use yet, so these are what holds up an upload. */
export const isUntranslated = (row: Pick<DraftRow, 'baseLang'>) =>
  !row.baseLang?.trim();
/** Untranslated because its analysis has not run, rather than failed. */
export const isUntried = (row: Pick<DraftRow, 'baseLang' | 'review'>) =>
  isUntranslated(row) && (!row.review || row.review === notAnalysed);
/** Many subtitles joined into one line: translated, but hard to study from. */
export function isOverlong(
  row: Span,
  { cues }: Pick<Batch, 'cues'>,
  language: PreciseLanguage = chinese,
) {
  const touched = cues.filter(
    (c) => c.start < row.end && c.start + chars(c.text).length > row.start,
  ).length;
  return touched > 4 && row.end - row.start > (spaced(language) ? 160 : 40);
}
export function active(rows: DraftRow[], time: number) {
  return rows.findLast((r) => r.time <= time && time < r.endTime);
}
