// Empty when the text has non-Latin letters: dropping them would lose meaning.
export const slugify = (text: string) => {
  if (/(?!\p{Script=Latin})\p{L}/u.test(text)) return '';
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '-')
    .replace(/^-+|-+$/g, '');
};
