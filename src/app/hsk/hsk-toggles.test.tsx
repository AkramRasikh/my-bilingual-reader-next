import { fireEvent, render, screen } from '@testing-library/react';
import LearningScreenActionBarVideoControls from '../LearningScreen/LearningScreenActionBarVideoControls';
import { PlaybackCaptionStack } from '../LearningScreen/LearningScreenPlaybackCaptions';
import ReviewSentenceOverlayText from '../LearningScreen/ReviewSentenceOverlayText';
import SentenceBreakdown from '@/components/custom/SentenceBreakdown';
import { HIDDEN_HSK_LEVELS_KEY } from './hidden-hsk-levels';

let mockLanguage = 'chinese';
jest.mock('../LearningScreen/useLearningScreen', () => ({
  __esModule: true,
  default: () => ({ languageSelectedState: mockLanguage, elapsed: 0 }),
}));

jest.mock('@/app/Providers/FetchDataProvider', () => ({
  useFetchData: () => ({}),
}));

const vocab = [
  { surfaceForm: '可是', meaning: 'but', hskLevel: 3 },
  { surfaceForm: '笑话', meaning: 'joke', hskLevel: 4 },
  { surfaceForm: '哈利', meaning: 'Harry', hskLevel: null },
];

const Screen = () => (
  <>
    <LearningScreenActionBarVideoControls />
    <SentenceBreakdown
      vocab={vocab}
      thisSentencesSavedWords={[]}
      handleSaveFunc={jest.fn()}
      meaning='whole sentence'
      languageSelectedState='chinese'
      handleBreakdownSentence={undefined}
    />
  </>
);

beforeEach(() => {
  localStorage.clear();
  mockLanguage = 'chinese';
});

it('hides levels 1–3 by default and updates and remembers a change', () => {
  render(<Screen />);
  const states = [1, 2, 3, 4, 5, 6, 7].map((level) =>
    screen.getByTestId(`hsk-${level}-switch`).getAttribute('aria-checked'),
  );
  expect(states).toEqual([
    'true', 'true', 'true', 'false', 'false', 'false', 'false',
  ]);

  expect(screen.queryByText('but')).not.toBeInTheDocument();
  // jsdom drops "inherit"; what matters is that the word colour is gone.
  expect(screen.getByText('可是').style.color).toBe('');
  expect(screen.getByText('笑话').style.color).not.toBe('');
  expect(screen.getByText('可是').style.textDecorationLine).toBe('underline');
  expect(screen.getByText('joke')).toBeInTheDocument();
  expect(screen.getByText('Harry')).toBeInTheDocument();
  expect(screen.getByTestId('sentence-breakdown-target-lang').textContent).toBe(
    '可是笑话哈利',
  );

  fireEvent.click(screen.getByTestId('hsk-3-switch'));
  fireEvent.click(screen.getByTestId('hsk-4-switch'));
  expect(screen.getByText('but')).toBeInTheDocument();
  expect(screen.queryByText('joke')).not.toBeInTheDocument();
  expect(screen.getByText('Harry')).toBeInTheDocument();
  expect(localStorage.getItem(HIDDEN_HSK_LEVELS_KEY)).toBe('[1,2,4]');
});

it.each(['japanese', 'arabic', 'french'])('has no toggles for %s', (language) => {
  mockLanguage = language;
  render(<LearningScreenActionBarVideoControls />);
  expect(screen.queryByTestId('hsk-definitions-toggles')).not.toBeInTheDocument();
});

it('applies to the sentence review overlay', () => {
  render(
    <ReviewSentenceOverlayText
      targetLang='可是笑话哈利'
      baseLang='whole sentence'
      showEnglish
      showBreakdown
      sentenceStructure='x'
      vocab={vocab}
      languageSelectedState='chinese'
    />,
  );
  expect(
    screen.getByTestId('learning-screen-review-sentence-word-meanings')
      .textContent,
  ).toBe('jokeHarry');
  expect(
    screen.getAllByTestId('word-pinyin').map((item) => item.textContent),
  ).toEqual(['xiào\u2009huà', 'hā\u2009lì']);
});

it('applies to the video captions', () => {
  render(
    <PlaybackCaptionStack
      previous={null}
      current={{
        id: 's1',
        targetLang: '可是笑话哈利',
        baseLang: 'whole sentence',
        sentenceStructure: 'x',
        vocab,
      }}
      showEnglish
      showBreakdown
      languageSelectedState='chinese'
    />,
  );
  expect(screen.queryByText('but')).not.toBeInTheDocument();
  expect(screen.getByText('joke')).toBeInTheDocument();
  expect(screen.getByText('Harry')).toBeInTheDocument();
  expect(screen.getByText('可是').style.textDecorationLine).toBe('underline');
});
