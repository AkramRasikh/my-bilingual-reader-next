/**
 * Places definition labels above and below one row of Chinese words.
 *
 * Every label starts at its word's left edge and only ever extends right, so a
 * row is solved from right to left: a label fits on a level when it ends before
 * the nearest label or stem already there. Pinyin stacks with its English, on
 * the side facing the Chinese, so a label is as wide as the wider of the two.
 */

export type LabelSide = 'above' | 'below';
export type LabelChange = 'short' | 'no-pinyin' | 'cut' | 'omitted';

export type LabelText = {
  /** The definition, and the part before its first separator. */
  full: string;
  short: string;
  pinyin: string;
};

export type LayoutWord = { width: number; label?: LabelText };

export type LabelMeasure = {
  english: (text: string) => number;
  pinyin: (text: string) => number;
  /** Widths of the first 1, 2, … characters, each followed by "…". */
  cutWidths: (text: string) => number[];
};

export type PlacedLabel = {
  side: LabelSide;
  /** 1 is nearest the Chinese. */
  level: number;
  english: string;
  pinyin: string;
  changes: LabelChange[];
};

export type RowLayout = {
  /** Space added before each word, in px. */
  gaps: number[];
  labels: (PlacedLabel | null)[];
  levels: Record<LabelSide, number>;
  /** Right edge of the row and its labels. */
  width: number;
};

export const MAX_LEVELS: Record<LabelSide, number> = { above: 3, below: 2 };
/** Clear space between a label and the next label or stem, at 16px text. */
export const LABEL_SPACING = 5;
const BEAM_WIDTH = 150;

// Penalties, each larger than everything after it can add up to.
const COST = {
  omitted: 1e6,
  cut: 1e4,
  cutCharacter: 100,
  noPinyin: 20,
  short: 10,
  level: 1,
  distance: 0.05,
  sameSide: 0.001,
};

type Variant = {
  english: string;
  pinyin: string;
  width: number;
  cost: number;
  changes: LabelChange[];
};

type Candidate = { variants: Variant[]; short: string; cutWidths: number[] };

type Step = { index: number; label: PlacedLabel; right: number; next: Step | null };

type State = {
  /** Nearest obstacle on each level: above 1–3, then below 1–2. */
  obstacles: number[];
  above: number;
  below: number;
  side: LabelSide | null;
  cost: number;
  steps: Step | null;
};

/** The part of a definition before its first ";" or " / ". */
export function shortDefinition(definition: string) {
  return definition.split(/\s*;\s*|\s+\/\s+/)[0].trim() || definition;
}

function candidateFor(label: LabelText, measure: LabelMeasure): Candidate {
  const pinyinWidth = label.pinyin ? measure.pinyin(label.pinyin) : 0;
  const fullWidth = measure.english(label.full);
  const isShorter = label.short !== label.full;
  const shortWidth = isShorter ? measure.english(label.short) : fullWidth;
  const shortCost = isShorter ? COST.short : 0;
  const shortChange: LabelChange[] = isShorter ? ['short'] : [];

  const variants: Variant[] = [
    {
      english: label.full,
      pinyin: label.pinyin,
      width: Math.max(fullWidth, pinyinWidth),
      cost: 0,
      changes: [],
    },
  ];
  if (isShorter) {
    variants.push({
      english: label.short,
      pinyin: label.pinyin,
      width: Math.max(shortWidth, pinyinWidth),
      cost: shortCost,
      changes: shortChange,
    });
  }
  // Dropping the pinyin only helps when it is the wider line.
  if (pinyinWidth > shortWidth) {
    variants.push({
      english: label.short,
      pinyin: '',
      width: shortWidth,
      cost: shortCost + COST.noPinyin,
      changes: [...shortChange, 'no-pinyin'],
    });
  }
  return { variants, short: label.short, cutWidths: measure.cutWidths(label.short) };
}

/** Best placement for fixed word positions. */
function placeLabels(
  lefts: number[],
  candidates: (Candidate | null)[],
  limit: number,
  spacing: number,
): State {
  let states: State[] = [
    {
      obstacles: [limit, limit, limit, limit, limit],
      above: 0,
      below: 0,
      side: null,
      cost: 0,
      steps: null,
    },
  ];

  for (let index = lefts.length - 1; index >= 0; index -= 1) {
    const candidate = candidates[index];
    if (!candidate) continue;
    const left = lefts[index];
    const best = new Map<string, State>();

    const keep = (state: State) => {
      const key = `${state.obstacles.join()}|${state.above}|${state.below}|${state.side}`;
      const existing = best.get(key);
      if (!existing || state.cost < existing.cost) best.set(key, state);
    };

    const place = (
      state: State,
      side: LabelSide,
      level: number,
      { english, pinyin, width, cost, changes }: Variant,
    ) => {
      const offset = side === 'above' ? 0 : MAX_LEVELS.above;
      const obstacles = [...state.obstacles];
      // The label starts here, and its stem crosses every nearer level.
      for (let k = 0; k < level; k += 1) {
        obstacles[offset + k] = left - spacing;
      }
      const above = side === 'above' ? Math.max(state.above, level) : state.above;
      const below = side === 'below' ? Math.max(state.below, level) : state.below;
      keep({
        obstacles,
        above,
        below,
        side,
        cost:
          state.cost +
          cost +
          (above + below - state.above - state.below) * COST.level +
          level * COST.distance +
          (side === state.side ? COST.sameSide : 0),
        steps: {
          index,
          label: { side, level, english, pinyin, changes },
          right: left + width,
          next: state.steps,
        },
      });
    };

    for (const state of states) {
      for (const side of ['above', 'below'] as const) {
        const offset = side === 'above' ? 0 : MAX_LEVELS.above;
        for (const variant of candidate.variants) {
          for (let level = 1; level <= MAX_LEVELS[side]; level += 1) {
            if (left + variant.width > state.obstacles[offset + level - 1]) {
              continue;
            }
            place(state, side, level, variant);
            break;
          }
        }

        for (let level = 1; level <= MAX_LEVELS[side]; level += 1) {
          const room = state.obstacles[offset + level - 1] - left;
          let count = candidate.cutWidths.length;
          while (count > 0 && candidate.cutWidths[count - 1] > room) count -= 1;
          if (count === 0) continue;
          place(state, side, level, {
            english: `${candidate.short.slice(0, count).trimEnd()}…`,
            pinyin: '',
            width: candidate.cutWidths[count - 1],
            cost:
              COST.cut +
              (candidate.short.length - count) * COST.cutCharacter,
            changes: ['cut'],
          });
        }
      }
      keep({ ...state, cost: state.cost + COST.omitted });
    }

    states = [...best.values()]
      .sort((a, b) => a.cost - b.cost)
      .slice(0, BEAM_WIDTH);
  }

  return states[0];
}

const cutLabels = (state: State, total: number) => {
  let cut = 0;
  let placed = 0;
  for (let step = state.steps; step; step = step.next) {
    placed += 1;
    if (step.label.changes.includes('cut')) cut += 1;
  }
  return cut + (total - placed);
};

function leftEdges(widths: number[], gaps: number[]) {
  let x = 0;
  return widths.map((width, index) => {
    const left = x + gaps[index];
    x = left + width;
    return left;
  });
}

export function layoutRow(
  words: LayoutWord[],
  measure: LabelMeasure,
  limit: number,
  maxGap: number,
  spacing = LABEL_SPACING,
): RowLayout {
  const widths = words.map((word) => word.width);
  const candidates = words.map((word) =>
    word.label ? candidateFor(word.label, measure) : null,
  );
  const total = candidates.filter(Boolean).length;
  const chinese = widths.reduce((sum, width) => sum + width, 0);
  let gaps = words.map(() => 0);

  const solve = (tryGaps: number[]) =>
    placeLabels(leftEdges(widths, tryGaps), candidates, limit, spacing);

  let state = solve(gaps);
  let cut = cutLabels(state, total);

  // Only labels that would otherwise be cut may open a gap between two words.
  while (cut > 0) {
    const used = gaps.reduce((sum, gap) => sum + gap, 0);
    const room = Math.min(maxGap, limit - chinese - used);
    if (room < 1) break;

    let best: { index: number; state: State; cut: number } | null = null;
    for (let index = 1; index < words.length; index += 1) {
      if (gaps[index] > 0) continue;
      const attempt = solve(gaps.map((gap, i) => (i === index ? room : gap)));
      const attemptCut = cutLabels(attempt, total);
      if (attemptCut >= cut) continue;
      if (
        !best ||
        attemptCut < best.cut ||
        (attemptCut === best.cut && attempt.cost < best.state.cost)
      ) {
        best = { index, state: attempt, cut: attemptCut };
      }
    }
    if (!best) break;

    // Narrow the gap to what the labels actually need.
    const { index } = best;
    let low = 0;
    let high = room;
    while (high - low > 0.5) {
      const middle = (low + high) / 2;
      const attempt = solve(gaps.map((gap, i) => (i === index ? middle : gap)));
      if (cutLabels(attempt, total) <= best.cut) {
        high = middle;
        best.state = attempt;
      } else {
        low = middle;
      }
    }
    gaps = gaps.map((gap, i) => (i === index ? high : gap));
    state = solve(gaps);
    cut = cutLabels(state, total);
  }

  const labels: (PlacedLabel | null)[] = words.map(() => null);
  let width = chinese + gaps.reduce((sum, gap) => sum + gap, 0);
  for (let step = state.steps; step; step = step.next) {
    labels[step.index] = step.label;
    width = Math.max(width, step.right);
  }
  return {
    gaps,
    labels,
    levels: { above: state.above, below: state.below },
    width,
  };
}

/** Splits words into rows no wider than the limit, never inside a word. */
export function splitRows(widths: number[], limit: number) {
  const rows: number[][] = [];
  let used = 0;
  widths.forEach((width, index) => {
    if (!rows.length || used + width > limit) {
      rows.push([]);
      used = 0;
    }
    rows[rows.length - 1].push(index);
    used += width;
  });
  return rows;
}
