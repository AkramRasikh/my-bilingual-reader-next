import { fireEvent, render, screen } from '@testing-library/react';
import { PlaybackCaptionStack } from '../LearningScreen/LearningScreenPlaybackCaptions';
import SentenceBreakdown from '@/components/custom/SentenceBreakdown';
import { isSameAsEnglish } from './same-as-english';

jest.mock('@/app/Providers/FetchDataProvider', () => ({ useFetchData: () => ({}) }));
beforeEach(() => localStorage.clear());

it.each([
  ['Montreux', 'Montreux (place name)', true],
  ['festival', 'festival', true],
  ['Québec', 'Quebec', true],
  ['Présentation', 'presentation', true],
  ['“Tirailleurs”', '“Tirailleurs” (title)', true],
  ['YouTube', 'YouTube', true],
  ['pain', 'bread', false],
  ['film', 'film/movie', false],
  ['手話YouTube', 'sign language YouTube', false],
  ['東京', 'Tokyo', false],
  ['?!', '...', false],
  ['Montreux', '', false],
  [undefined, undefined, false],
])('%s = %s: %s', (word, meaning, same) => {
  expect(isSameAsEnglish(word, meaning)).toBe(same);
});

it.each([
  ['french', 'hidden-french-common-words', '0'],
  ['japanese', 'hidden-jlpt-levels', '[]'],
  ['chinese', 'hidden-hsk-levels', '[]'],
])('hides them in %s with every toggle off, and a click reveals', (language, key, off) => {
  localStorage.setItem(key, off);
  const vocab = [
    { surfaceForm: 'Montreux', meaning: 'Montreux (place name)' },
    { surfaceForm: '好', meaning: 'good' },
  ];
  const { unmount } = render(
    <PlaybackCaptionStack
      previous={null}
      current={{ id: 's1', targetLang: 'x', baseLang: 'y', sentenceStructure: 'x', vocab }}
      showEnglish
      showBreakdown
      languageSelectedState={language}
    />,
  );
  const english = () =>
    screen.getAllByTestId('caption-label-english').map((label) => label.textContent);
  expect(english()).toEqual(['good']);
  fireEvent.click(screen.getByText(/^Montreux/));
  expect(english()).toEqual(['Montreux (place name)', 'good']);
  fireEvent.click(screen.getByText(/^Montreux\s*$/));
  expect(english()).toEqual(['good']);
  unmount();

  render(
    <SentenceBreakdown
      vocab={vocab}
      thisSentencesSavedWords={[]}
      handleSaveFunc={jest.fn()}
      meaning='whole'
      languageSelectedState={language}
      handleBreakdownSentence={undefined}
    />,
  );
  expect(screen.getByTestId('sentence-breakdown-structure').textContent).toBe('good');
});
