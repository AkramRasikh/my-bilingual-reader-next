import { fireEvent, render, screen } from '@testing-library/react';
import LearningScreenActionBarVideoControls from '../LearningScreen/LearningScreenActionBarVideoControls';
import { PlaybackCaptionStack } from '../LearningScreen/LearningScreenPlaybackCaptions';
import ReviewSentenceOverlayText from '../LearningScreen/ReviewSentenceOverlayText';
import SentenceBreakdown from '@/components/custom/SentenceBreakdown';
import { HIDDEN_FRENCH_COMMON_WORDS_KEY } from './hidden-french-common-words';

let mockLanguage = 'french';
jest.mock('../LearningScreen/useLearningScreen', () => ({
  __esModule: true,
  default: () => ({ languageSelectedState: mockLanguage, elapsed: 0 }),
}));
jest.mock('@/app/Providers/FetchDataProvider', () => ({ useFetchData: () => ({}) }));

const vocab = [
  { surfaceForm: "l'homme", meaning: 'the man', commonRank: 108 },
  { surfaceForm: 'mille', meaning: 'thousand', commonRank: 1000 },
  { surfaceForm: 'rare', meaning: 'scarce', commonRank: 1001 },
  { surfaceForm: 'Lausanne', meaning: 'city', commonRank: null },
];
const sentence = {
  targetLang: "l'homme mille rare Lausanne",
  baseLang: 'whole sentence',
  sentenceStructure: 'x',
  vocab,
};
const Screen = () => (
  <>
    <LearningScreenActionBarVideoControls />
    <SentenceBreakdown
      vocab={vocab}
      thisSentencesSavedWords={[]}
      handleSaveFunc={jest.fn()}
      meaning='whole sentence'
      languageSelectedState='french'
      handleBreakdownSentence={undefined}
    />
  </>
);
const shown = () =>
  vocab.map(({ meaning }) => meaning).filter((text) => screen.queryByText(text));

beforeEach(() => {
  localStorage.clear();
  mockLanguage = 'french';
});

it('hides the 1,000 most common words by default', () => {
  render(<Screen />);
  expect(screen.getByRole('radiogroup')).toHaveAccessibleName('Hide common words');
  expect(screen.getAllByRole('radio')).toHaveLength(5);
  expect(
    screen.getByRole('radio', { name: '1,000 most common words' }),
  ).toBeChecked();
  expect(shown()).toEqual(['scarce', 'city']);
});

it('has one choice, applies it and remembers it', () => {
  const { unmount } = render(<Screen />);
  fireEvent.click(screen.getByTestId('french-500-radio'));
  expect(screen.getAllByRole('radio', { checked: true })).toEqual([
    screen.getByTestId('french-500-radio'),
  ]);
  expect(shown()).toEqual(['thousand', 'scarce', 'city']);
  expect(localStorage.getItem(HIDDEN_FRENCH_COMMON_WORDS_KEY)).toBe('500');
  expect(localStorage).toHaveLength(1);

  unmount();
  render(<Screen />);
  expect(screen.getByTestId('french-500-radio')).toBeChecked();
});

it('shows everything when Off', () => {
  render(<Screen />);
  fireEvent.click(screen.getByTestId('french-0-radio'));
  expect(shown()).toHaveLength(4);
});

it('falls back to 1,000 when the saved choice is unreadable', () => {
  localStorage.setItem(HIDDEN_FRENCH_COMMON_WORDS_KEY, 'nonsense');
  render(<Screen />);
  expect(screen.getByTestId('french-1000-radio')).toBeChecked();
});

it('leaves the arrow keys to the page after a mouse click', () => {
  render(<Screen />);
  const radio = screen.getByTestId('french-500-radio');
  radio.focus();
  fireEvent.click(radio, { detail: 1 });
  expect(radio).not.toHaveFocus();

  const onKeyDown = jest.fn();
  window.addEventListener('keydown', onKeyDown);
  fireEvent.keyDown(radio, { key: 'ArrowRight' });
  expect(onKeyDown).not.toHaveBeenCalled();
  fireEvent.keyDown(radio, { key: 'q' });
  expect(onKeyDown).toHaveBeenCalledTimes(1);
  window.removeEventListener('keydown', onKeyDown);
});

it.each([
  ['french', 'french'],
  ['japanese', 'jlpt'],
  ['chinese', 'hsk'],
  ['arabic', null],
])('%s shows only its own group', (language, group) => {
  mockLanguage = language;
  render(<LearningScreenActionBarVideoControls />);
  expect(
    ['hsk', 'jlpt', 'french'].filter((id) =>
      screen.queryByTestId(`${id}-definitions-toggles`),
    ),
  ).toEqual(group ? [group] : []);
});

it('applies to the sentence review overlay, and a click reveals', () => {
  render(
    <ReviewSentenceOverlayText {...sentence} showEnglish showBreakdown languageSelectedState='french' />,
  );
  const meanings = () =>
    screen.getByTestId('learning-screen-review-sentence-word-meanings').textContent;
  expect(meanings()).toBe('scarcecity');
  fireEvent.click(screen.getByText(/l'homme/));
  expect(meanings()).toBe('the manscarcecity');
  fireEvent.click(screen.getByText(/l'homme/));
  expect(meanings()).toBe('scarcecity');
});

it('labels each word of the video captions, without a line of definitions', () => {
  render(
    <PlaybackCaptionStack
      previous={null}
      current={{ id: 's1', ...sentence }}
      showEnglish
      showBreakdown
      languageSelectedState='french'
    />,
  );
  expect(shown()).toEqual(['scarce', 'city']);
  // Words keep their spaces; each definition belongs to its own word, without a reading.
  expect(screen.getByText(/l'homme/).textContent).toBe("l'homme\u00A0");
  expect(
    screen
      .getAllByTestId('caption-label')
      .map((label) => label.closest('[data-caption-word]')?.textContent),
  ).toEqual(['rare\u00A0scarce', 'Lausanne\u00A0city']);
  expect(
    screen.queryByTestId('playback-caption-current-word-meanings'),
  ).not.toBeInTheDocument();
  expect(screen.queryByTestId('caption-label-pinyin')).not.toBeInTheDocument();

  fireEvent.click(screen.getByText(/l'homme/));
  expect(screen.getAllByTestId('caption-label')).toHaveLength(3);
  expect(screen.queryByTestId('word-pinyin')).not.toBeInTheDocument();
});
