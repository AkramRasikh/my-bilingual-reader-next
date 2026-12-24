import { fireEvent, render, screen } from '@testing-library/react';
import LearningScreenActionBarVideoControls from '../LearningScreen/LearningScreenActionBarVideoControls';
import { PlaybackCaptionStack } from '../LearningScreen/LearningScreenPlaybackCaptions';
import ReviewSentenceOverlayText from '../LearningScreen/ReviewSentenceOverlayText';
import SentenceBreakdown from '@/components/custom/SentenceBreakdown';
import { HIDDEN_JLPT_LEVELS_KEY } from './hidden-jlpt-levels';

let mockLanguage = 'japanese';
jest.mock('../LearningScreen/useLearningScreen', () => ({
  __esModule: true,
  default: () => ({ languageSelectedState: mockLanguage, elapsed: 0 }),
}));
jest.mock('@/app/Providers/FetchDataProvider', () => ({ useFetchData: () => ({}) }));

const vocab = [
  { surfaceForm: '本', meaning: 'book', jlptLevel: 5 },
  { surfaceForm: 'を', meaning: 'object marker', jlptLevel: 0 },
  { surfaceForm: '握って', meaning: 'grip', jlptLevel: 3, transliteration: 'nigitte', romaji: 'x' },
  { surfaceForm: '久保井', meaning: 'Kuboi', jlptLevel: null, romaji: 'kuboi' },
];
const sentence = {
  targetLang: '本を握って久保井',
  baseLang: 'whole sentence',
  sentenceStructure: 'x',
  vocab,
};

beforeEach(() => {
  localStorage.clear();
  mockLanguage = 'japanese';
});

it('hides grammar, N5 and N4 by default and remembers a change', () => {
  render(
    <>
      <LearningScreenActionBarVideoControls />
      <SentenceBreakdown
        vocab={vocab}
        thisSentencesSavedWords={[]}
        handleSaveFunc={jest.fn()}
        meaning='whole sentence'
        languageSelectedState='japanese'
        handleBreakdownSentence={undefined}
      />
    </>,
  );
  expect(
    [0, 5, 4, 3, 2, 1].map((level) =>
      screen.getByTestId(`jlpt-${level}-switch`).getAttribute('aria-checked'),
    ),
  ).toEqual(['true', 'true', 'true', 'false', 'false', 'false']);
  expect(screen.queryByText('book')).not.toBeInTheDocument();
  expect(screen.queryByText('object marker')).not.toBeInTheDocument();
  expect(screen.getByText('grip')).toBeInTheDocument();
  expect(screen.getByText('Kuboi')).toBeInTheDocument();

  fireEvent.click(screen.getByTestId('jlpt-5-switch'));
  fireEvent.click(screen.getByTestId('jlpt-3-switch'));
  expect(screen.getByText('book')).toBeInTheDocument();
  expect(screen.queryByText('grip')).not.toBeInTheDocument();
  expect(localStorage.getItem(HIDDEN_JLPT_LEVELS_KEY)).toBe('[0,3,4]');
  expect(localStorage.getItem('hidden-hsk-levels')).toBeNull();
});

it.each([
  ['japanese', true, false],
  ['chinese', false, true],
  ['arabic', false, false],
  ['french', false, false],
])('%s shows only its own toggles', (language, jlpt, hsk) => {
  mockLanguage = language;
  render(<LearningScreenActionBarVideoControls />);
  expect(Boolean(screen.queryByTestId('jlpt-definitions-toggles'))).toBe(jlpt);
  expect(Boolean(screen.queryByTestId('hsk-definitions-toggles'))).toBe(hsk);
});

it('applies to the sentence review overlay, and a click reveals', () => {
  render(
    <ReviewSentenceOverlayText {...sentence} showEnglish showBreakdown languageSelectedState='japanese' />,
  );
  const meanings = () =>
    screen.getByTestId('learning-screen-review-sentence-word-meanings').textContent;
  expect(meanings()).toBe('gripKuboi');
  // Saved transliterations win; hidden words have no reading.
  expect(
    screen.getAllByTestId('word-pinyin').map((item) => item.textContent),
  ).toEqual(['nigitte', 'kuboi']);
  fireEvent.click(screen.getByText('本'));
  expect(meanings()).toBe('bookgripKuboi');
});

it('applies to the video captions', () => {
  render(
    <PlaybackCaptionStack
      previous={null}
      current={{ id: 's1', ...sentence }}
      showEnglish
      showBreakdown
      languageSelectedState='japanese'
    />,
  );
  expect(screen.queryByText('book')).not.toBeInTheDocument();
  expect(screen.getByText('grip')).toBeInTheDocument();
  // Aligned labels, as in Chinese, instead of a line of definitions.
  expect(
    screen.getAllByTestId('caption-label').map((label) => label.textContent),
  ).toEqual(['gripnigitte', 'Kuboikuboi']);
});
