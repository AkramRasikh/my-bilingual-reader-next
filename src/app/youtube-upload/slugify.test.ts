import { slugify } from './slugify';

test.each([
  ['How to Cook Rice', 'how-to-cook-rice'],
  ["  Don't stop -- it's 5 o’clock!  ", 'dont-stop-its-5-oclock'],
  ['Café culture', 'cafe-culture'],
  ['already-a-slug_2', 'already-a-slug_2'],
  ['日本語 lesson', ''],
  ['!!!', ''],
])('slugifies %j', (text, slug) => {
  expect(slugify(text)).toBe(slug);
});
