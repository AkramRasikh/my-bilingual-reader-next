/** Frequency rank of the dictionary form behind each word form. */
export type FrenchRanks = ReadonlyMap<string, number>;

/**
 * Listed, but too rare to ship a rank for. Kept for forms with several parts, so that
 * "arc-en-ciel" isn't split and ranked by its common parts.
 */
export const RARE = 0;

const ELISIONS: ReadonlyMap<string, string> = new Map([
  ["l'", 'le'],
  ["j'", 'je'],
  ["d'", 'de'],
  ["qu'", 'que'],
  ["c'", 'ce'],
  ["n'", 'ne'],
  ["s'", 'se'],
  ["t'", 'te'],
  ["m'", 'me'],
  ["jusqu'", 'jusque'],
  ["lorsqu'", 'lorsque'],
  ["puisqu'", 'puisque'],
  ["quoiqu'", 'quoique'],
]);
const LEADING_ELISION = /^((?:jusqu|lorsqu|puisqu|quoiqu|qu|[ljdcnstm])')(.+)$/;
const HAS_LETTER_OR_NUMBER = /[\p{L}\p{N}]/u;

/** Removes surrounding punctuation, but keeps the apostrophe of a bare "l'". */
function trimPunctuation(word: string) {
  const trimmed = word
    .replace(/^[^\p{L}\p{N}]+/u, '')
    .replace(/[^\p{L}\p{N}']+$/u, '');
  return ELISIONS.has(trimmed)
    ? trimmed
    : trimmed.replace(/[^\p{L}\p{N}]+$/u, '');
}

/** The spelling used by Lexique. */
export function normalizeFrench(text: string) {
  return trimPunctuation(
    text
      .normalize('NFC')
      .toLowerCase()
      .replace(/[’‘ʼ]/g, "'")
      .replace(/[‐‑]/g, '-')
      .replace(/œ/g, 'oe')
      .replace(/æ/g, 'ae')
      .replace(/\s+/g, ' '),
  );
}

/**
 * The words to look up for a form: the whole form when it is listed, otherwise its parts
 * around spaces, elisions and hyphens.
 */
export function frenchParts(text: string, ranks: FrenchRanks): string[] {
  const word = normalizeFrench(text);
  if (!HAS_LETTER_OR_NUMBER.test(word)) return [];
  const elided = ELISIONS.get(word);
  if (elided) return [elided];
  if (ranks.has(word)) return [word];

  if (word.includes(' ')) {
    return word.split(' ').flatMap((part) => frenchParts(part, ranks));
  }
  const elision = LEADING_ELISION.exec(word);
  if (elision) {
    return [ELISIONS.get(elision[1])!, ...frenchParts(elision[2], ranks)];
  }
  if (word.includes('-')) {
    const parts = word.split('-');
    return parts
      .filter(
        // The linking t of "a-t-il" means nothing.
        (part, index) =>
          !(part === 't' && index > 0 && index < parts.length - 1),
      )
      .flatMap((part) => frenchParts(part, ranks));
  }
  return [word];
}

/**
 * Rank of a form (1 = most common), that of its rarest part when it isn't listed itself.
 * Null, so always shown: unknown or rare words, and phrases without their own entry,
 * whose meaning often isn't clear from their words ("il y a").
 */
export function getFrenchRank(text: string, ranks: FrenchRanks): number | null {
  const parts = frenchParts(text, ranks);
  if (parts.length === 0) return null;
  const isPhrase = normalizeFrench(text).includes(' ');
  if (isPhrase && parts.length > 1) return null;

  let rarest = 0;
  for (const part of parts) {
    const rank = ranks.get(part);
    if (!rank) return null;
    rarest = Math.max(rarest, rank);
  }
  return rarest;
}

/** The list is only downloaded from our own server when French is open. */
export async function loadFrenchRanks(): Promise<FrenchRanks> {
  const { default: ranks } = await import('./french-ranks.json');
  // A Map, so that words such as "constructor" don't match object properties.
  return new Map(Object.entries(ranks as Record<string, number>));
}
