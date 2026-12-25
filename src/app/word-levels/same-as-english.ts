/** Only letters and numbers count: not capitals, accents or punctuation. */
const comparable = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/**
 * Whether a word reads the same as its definition, such as a name or an English word:
 * "Montreux" = "Montreux (place name)". Notes in brackets are ignored.
 */
export function isSameAsEnglish(surfaceForm?: string, meaning?: string) {
  const word = comparable(surfaceForm ?? '');
  if (!word || !meaning) return false;
  return (
    word === comparable(meaning) ||
    word === comparable(meaning.replace(/\([^)]*\)/g, ' '))
  );
}
