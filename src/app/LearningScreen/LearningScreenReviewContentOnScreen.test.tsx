import { moveCaption, resetCaptionPosition } from './captionPosition';
import { act, render, screen } from '@testing-library/react';
import { PLAYBACK_CAPTION_PLATE_CLASS } from './playbackCaptionSurface';
import LearningScreenReviewContentOnScreen, {
  reviewWordLinesMatch,
} from './LearningScreenReviewContentOnScreen';
import {
  publishReviewOverlayWait,
  resetReviewOverlayWait,
} from './reviewOverlayWait';

const mockLearningScreenState = {
  firstElIdInReview: null as string | null,
  firstWordDefinitionInReview: null as string | null,
  firstWordInReviewDisplay: null,
  postSnippetsMemoized: [] as unknown[],
  postSentencesMemoized: [] as Array<{
    id: string;
    targetLang: string;
    baseLang: string;
    meaning?: string;
    sentenceStructure?: string;
  }>,
  isSavedLoopPlayingState: null,
  currentTime: 0,
  ref: { current: null },
  mediaDuration: 10,
  sentenceMapMemoized: {},
  threeSecondLoopState: null,
  isVideoPlaying: false,
  handleUpdateSnippet: jest.fn(),
  isBreakingDownSentenceArrState: [] as string[],
  handleBreakdownSentence: jest.fn(),
  getSentenceDataOfOverlappingWordsDuringSave: jest.fn(),
  selectedContentTitleState: '',
  handleSaveWord: jest.fn(),
  handleDeleteWordDataProvider: jest.fn(),
  setThreeSecondLoopState: jest.fn(),
  setContractThreeSecondLoopState: jest.fn(),
  handleLoopReviewMode: jest.fn(),
  isInReviewMode: false,
  onlyShowEngState: false,
  showPlaybackCaptionsState: false,
  playbackCaptionBreakdownId: null as string | null,
};

const mockFetchData = {
  languageSelectedState: 'Chinese',
  wordsState: [] as Array<{
    id: string;
    surfaceForm?: string;
    baseForm?: string;
  }>,
};

jest.mock('./useLearningScreen', () => () => mockLearningScreenState);

jest.mock('@/app/Providers/FetchDataProvider', () => ({
  useFetchData: () => mockFetchData,
}));

function expectCaptionPlate(element: Element | null) {
  expect(element).not.toBeNull();
  for (const className of PLAYBACK_CAPTION_PLATE_CLASS.split(' ')) {
    expect(element).toHaveClass(className);
  }
}

describe('reviewWordLinesMatch', () => {
  it('treats the details line and transliteration as the same text', () => {
    expect(
      reviewWordLinesMatch(
        'J\'ai posé un pied au Québec',
        'J\'ai posé un pied au Québec',
      ),
    ).toBe(true);
    expect(
      reviewWordLinesMatch(
        'J\'ai posé un pied au Québec',
        '  J\'ai   posé un pied au Québec  ',
      ),
    ).toBe(true);
  });

  it('keeps a transliteration that adds something to the details line', () => {
    expect(
      reviewWordLinesMatch(
        'J\'ai posé un pied au Québec - I set foot in Quebec',
        'J\'ai posé un pied au Québec',
      ),
    ).toBe(false);
  });
});

describe('LearningScreenReviewContentOnScreen caption contrast', () => {
  beforeEach(() => {
    mockLearningScreenState.firstElIdInReview = null;
    mockLearningScreenState.firstWordDefinitionInReview = null;
    mockLearningScreenState.firstWordInReviewDisplay = null;
    mockLearningScreenState.postSentencesMemoized = [];
    mockLearningScreenState.postSnippetsMemoized = [];
    mockLearningScreenState.sentenceMapMemoized = {};
    mockLearningScreenState.isInReviewMode = false;
    mockLearningScreenState.isSavedLoopPlayingState = null;
    mockLearningScreenState.isBreakingDownSentenceArrState = [];
    mockLearningScreenState.onlyShowEngState = false;
    mockLearningScreenState.playbackCaptionBreakdownId = null;
    mockFetchData.wordsState = [];
    resetReviewOverlayWait();
  });

  it('puts the caption plate behind a plain review sentence', () => {
    mockLearningScreenState.isInReviewMode = true;
    mockLearningScreenState.firstElIdInReview = 'sentence-1';
    mockLearningScreenState.postSentencesMemoized = [
      {
        id: 'sentence-1',
        targetLang: '你好',
        baseLang: 'hello',
      },
    ];

    render(<LearningScreenReviewContentOnScreen />);

    const target = screen.getByTestId(
      'learning-screen-review-sentence-target-lang',
    );
    expect(target).toHaveClass('text-white');
    expectCaptionPlate(target.parentElement?.parentElement?.parentElement ?? null);
  });

  it('puts a brick in the middle of the sentence overlay while that sentence is breaking down', () => {
    mockLearningScreenState.isInReviewMode = true;
    mockLearningScreenState.firstElIdInReview = 'sentence-1';
    mockLearningScreenState.postSentencesMemoized = [
      {
        id: 'sentence-1',
        targetLang: '你好',
        baseLang: 'hello',
      },
    ];
    mockLearningScreenState.isBreakingDownSentenceArrState = ['sentence-1'];

    render(<LearningScreenReviewContentOnScreen />);

    const plate = screen.getByTestId(
      'learning-screen-review-sentence-target-lang',
    ).parentElement?.parentElement?.parentElement;
    const brick = screen.getByTestId('sentence-breakdown-overlay-brick');
    expect(plate).toContainElement(brick);
    expect(plate).toHaveClass('opacity-60');
    expect(plate).toHaveAttribute('data-sentence-breakdown', 'on');
    expect(brick).toHaveClass('inset-0', 'items-center', 'justify-center');
    expect(brick.querySelector('span')).toHaveClass('opacity-60');
    expect(brick).toHaveTextContent('🧱');
  });

  it('shows the sentence meaning in place of the base language', () => {
    mockLearningScreenState.isInReviewMode = true;
    mockLearningScreenState.firstElIdInReview = 'sentence-1';
    mockLearningScreenState.postSentencesMemoized = [
      {
        id: 'sentence-1',
        targetLang: '你好',
        baseLang: 'hello',
        meaning: 'hello there',
      },
    ];

    render(<LearningScreenReviewContentOnScreen />);

    expect(
      screen.getByTestId('learning-screen-review-sentence-base-lang'),
    ).toHaveTextContent('hello there');
    expect(screen.queryByText('hello')).not.toBeInTheDocument();
  });

  it('keeps the opened breakdown meaning when English is hidden', () => {
    mockLearningScreenState.isInReviewMode = true;
    mockLearningScreenState.onlyShowEngState = true;
    mockLearningScreenState.playbackCaptionBreakdownId = 'sentence-1';
    mockLearningScreenState.firstElIdInReview = 'sentence-1';
    mockLearningScreenState.postSentencesMemoized = [
      {
        id: 'sentence-1',
        targetLang: '你好',
        baseLang: 'hello',
        meaning: 'hello there',
        sentenceStructure: 'greeting',
      },
    ];

    render(<LearningScreenReviewContentOnScreen />);

    expect(
      screen.getByTestId('learning-screen-review-sentence-base-lang'),
    ).toHaveTextContent('hello there');
    expect(screen.queryByText('hello')).not.toBeInTheDocument();
  });

  it('hides the review sentence meaning when English is hidden and the breakdown is closed', () => {
    mockLearningScreenState.isInReviewMode = true;
    mockLearningScreenState.onlyShowEngState = true;
    mockLearningScreenState.firstElIdInReview = 'sentence-1';
    mockLearningScreenState.postSentencesMemoized = [
      {
        id: 'sentence-1',
        targetLang: '你好',
        baseLang: 'hello',
        meaning: 'hello there',
        sentenceStructure: 'greeting',
      },
    ];

    render(<LearningScreenReviewContentOnScreen />);

    expect(
      screen.queryByTestId('learning-screen-review-sentence-base-lang'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('hello there')).not.toBeInTheDocument();
    expect(screen.queryByText('hello')).not.toBeInTheDocument();
  });

  it('moves a review sentence with the dragged caption position', () => {
    mockLearningScreenState.isInReviewMode = true;
    mockLearningScreenState.firstElIdInReview = 'sentence-1';
    mockLearningScreenState.postSentencesMemoized = [
      {
        id: 'sentence-1',
        targetLang: '你好',
        baseLang: 'hello',
      },
    ];

    render(<LearningScreenReviewContentOnScreen />);

    const stage = screen.getByTestId('review-overlay-stage');
    expect(stage).toHaveClass('justify-end');
    act(() => moveCaption({ x: 5, y: -30 }));
    expect(stage.style.left).toBe('5%');
    expect(stage.style.top).toBe('-30%');
    act(() => resetCaptionPosition());
    expect(stage.style.left).toBe('');
  });

  it('keeps a review snippet at the bottom', () => {
    mockLearningScreenState.isInReviewMode = true;
    mockLearningScreenState.isSavedLoopPlayingState = 'snip-1';
    mockLearningScreenState.postSnippetsMemoized = [
      {
        id: 'snip-1',
        time: 10,
        targetLang: '你好',
        baseLang: 'hello',
        vocab: [],
      },
    ];

    render(<LearningScreenReviewContentOnScreen />);

    const stage = screen.getByTestId('review-overlay-stage');
    expect(stage).toHaveClass('justify-end');
    expect(stage.style.paddingBottom).toBe('');
  });

  it('leaves the top review word overlay on its anchor', () => {
    mockLearningScreenState.isInReviewMode = true;
    mockLearningScreenState.firstElIdInReview = 'word-1';
    mockLearningScreenState.firstWordDefinitionInReview = 'a greeting';

    render(<LearningScreenReviewContentOnScreen />);

    const stage = screen.getByTestId('review-overlay-stage');
    expect(stage).toHaveClass('justify-start');
    expect(stage.style.paddingBottom).toBe('');
    expectCaptionPlate(screen.getByTestId('learning-screen-review-word-text'));
  });

  it('puts the caption plate on a review word line', () => {
    mockLearningScreenState.isInReviewMode = true;
    mockLearningScreenState.firstElIdInReview = 'word-1';
    mockLearningScreenState.firstWordDefinitionInReview = 'a greeting';

    render(<LearningScreenReviewContentOnScreen />);

    expectCaptionPlate(screen.getByTestId('learning-screen-review-word-text'));
  });

  it('puts a jigsaw inline to the left of a review word that is inside another saved word', () => {
    mockLearningScreenState.isInReviewMode = true;
    mockLearningScreenState.firstElIdInReview = 'word-1';
    mockLearningScreenState.firstWordDefinitionInReview = 'to explain in detail';
    mockLearningScreenState.firstWordInReviewDisplay = {
      surfaceForm: 'elaborate',
      baseForm: 'elaborate',
    };
    mockFetchData.wordsState = [
      { id: 'word-1', surfaceForm: 'elaborate', baseForm: 'elaborate' },
      {
        id: 'word-2',
        surfaceForm: 'elaborate on this issue',
        baseForm: 'elaborate on this issue',
      },
    ];

    render(<LearningScreenReviewContentOnScreen />);

    const word = screen.getByTestId('learning-screen-review-word-text');
    const cue = screen.getByTestId('learning-screen-review-word-containment');
    expect(word.firstElementChild).toBe(cue);
    expect(cue).toHaveTextContent('🧩');
    expect(cue).toHaveClass('inline');
    expect(cue).not.toHaveClass('block');
    expect(cue).toHaveAttribute('aria-label', 'Part of another saved word');
    expect(word).toHaveTextContent('to explain in detail');
  });

  it('leaves the jigsaw off when no other saved word contains the one being studied', () => {
    mockLearningScreenState.isInReviewMode = true;
    mockLearningScreenState.firstElIdInReview = 'word-1';
    mockLearningScreenState.firstWordDefinitionInReview = 'to explain in detail';
    mockLearningScreenState.firstWordInReviewDisplay = {
      surfaceForm: 'elaborate',
      baseForm: 'elaborate',
    };
    mockFetchData.wordsState = [
      { id: 'word-1', surfaceForm: 'elaborate', baseForm: 'elaborate' },
    ];

    render(<LearningScreenReviewContentOnScreen />);

    expect(
      screen.queryByTestId('learning-screen-review-word-containment'),
    ).not.toBeInTheDocument();
  });

  it('shows a box before the definition when the studied word contains another saved word', () => {
    mockLearningScreenState.isInReviewMode = true;
    mockLearningScreenState.firstElIdInReview = 'word-2';
    mockLearningScreenState.firstWordDefinitionInReview = 'to discuss this topic';
    mockLearningScreenState.firstWordInReviewDisplay = {
      surfaceForm: 'elaborate on this issue',
      baseForm: 'elaborate on this issue',
    };
    mockFetchData.wordsState = [
      { id: 'word-1', surfaceForm: 'elaborate', baseForm: 'elaborate' },
      {
        id: 'word-2',
        surfaceForm: 'elaborate on this issue',
        baseForm: 'elaborate on this issue',
      },
    ];

    render(<LearningScreenReviewContentOnScreen />);

    const word = screen.getByTestId('learning-screen-review-word-text');
    const cue = screen.getByTestId('learning-screen-review-word-container');
    expect(word.firstElementChild).toBe(cue);
    expect(cue).toHaveTextContent('📦');
    expect(cue).toHaveAttribute('aria-label', 'Contains another saved word');
    expect(
      screen.queryByTestId('learning-screen-review-word-containment'),
    ).not.toBeInTheDocument();
  });

  it('shows both the jigsaw and the box when the studied word is inside one saved word and contains another', () => {
    mockLearningScreenState.isInReviewMode = true;
    mockLearningScreenState.firstElIdInReview = 'word-2';
    mockLearningScreenState.firstWordDefinitionInReview = 'to discuss this topic';
    mockLearningScreenState.firstWordInReviewDisplay = {
      surfaceForm: 'elaborate on',
      baseForm: 'elaborate on',
    };
    mockFetchData.wordsState = [
      { id: 'word-1', surfaceForm: 'elaborate', baseForm: 'elaborate' },
      { id: 'word-2', surfaceForm: 'elaborate on', baseForm: 'elaborate on' },
      {
        id: 'word-3',
        surfaceForm: 'elaborate on this issue',
        baseForm: 'elaborate on this issue',
      },
    ];

    render(<LearningScreenReviewContentOnScreen />);

    expect(
      screen.getByTestId('learning-screen-review-word-containment'),
    ).toHaveTextContent('🧩');
    expect(
      screen.getByTestId('learning-screen-review-word-container'),
    ).toHaveTextContent('📦');
  });

  it('shows the clue count on the front card next to the containment emojis', () => {
    mockLearningScreenState.isInReviewMode = true;
    mockLearningScreenState.firstElIdInReview = 'word-1';
    mockLearningScreenState.firstWordDefinitionInReview =
      'How inaccurate are police shootings?';
    mockLearningScreenState.firstWordInReviewDisplay = {
      surfaceForm: '警察射击有多不准',
      baseForm: '警察射击有多不准',
      contextId: 's1',
    } as never;
    mockLearningScreenState.sentenceMapMemoized = {
      s1: {
        id: 's1',
        targetLang: '警察射击有多不准',
        sentenceStructure: 'x',
        vocab: ['警察', '射击', '有', '多', '不准'].map((surfaceForm) => ({
          surfaceForm,
        })),
      },
    };
    mockFetchData.wordsState = [
      { id: 'word-1', surfaceForm: '警察射击有多不准', baseForm: '警察射击有多不准' },
      { id: 'word-2', surfaceForm: '警察', baseForm: '警察' },
    ];

    render(<LearningScreenReviewContentOnScreen />);

    const word = screen.getByTestId('learning-screen-review-word-text');
    const count = screen.getByTestId('learning-screen-review-word-clue-count');
    expect(word).toContainElement(count);
    expect(count).toHaveTextContent('(0/5)');
    expect(count.previousElementSibling).toBe(
      screen.getByTestId('learning-screen-review-word-container'),
    );
    mockLearningScreenState.sentenceMapMemoized = {};
  });

  describe('opened 🧩 word from a broken-down sentence', () => {
    let frames: FrameRequestCallback[] = [];
    let held: number[] = [];
    const realRaf = window.requestAnimationFrame;
    const realCancel = window.cancelAnimationFrame;
    const realGetGamepads = navigator.getGamepads;

    const step = () =>
      act(() => {
        const queued = frames;
        frames = [];
        queued.forEach((frame) => frame(0));
      });

    beforeEach(() => {
      frames = [];
      held = [];
      window.requestAnimationFrame = (cb) => {
        frames.push(cb);
        return frames.length;
      };
      window.cancelAnimationFrame = () => {};
      Object.defineProperty(navigator, 'getGamepads', {
        configurable: true,
        value: () => [
          {
            mapping: 'standard',
            buttons: Array.from({ length: 17 }, (_, index) => ({
              pressed: held.includes(index),
              value: held.includes(index) ? 1 : 0,
            })),
          },
        ],
      });

      mockLearningScreenState.isInReviewMode = true;
      mockLearningScreenState.firstElIdInReview = 'word-2';
      mockLearningScreenState.firstWordDefinitionInReview = 'police';
      mockLearningScreenState.firstWordInReviewDisplay = {
        surfaceForm: '警察',
        baseForm: '警察',
        contextId: 's1',
      } as never;
      mockLearningScreenState.sentenceMapMemoized = {
        s1: {
          id: 's1',
          targetLang: '警察射击有多不准',
          meaning: 'How inaccurate are police shootings?',
          sentenceStructure: 'x',
          vocab: ['警察', '射击', '有', '多', '不准'].map((surfaceForm) => ({
            surfaceForm,
          })),
        },
      };
      mockFetchData.wordsState = [
        { id: 'word-1', surfaceForm: '警察射击有多不准', baseForm: '警察射击有多不准' },
        { id: 'word-2', surfaceForm: '警察', baseForm: '警察' },
      ];
    });

    afterEach(() => {
      window.requestAnimationFrame = realRaf;
      window.cancelAnimationFrame = realCancel;
      Object.defineProperty(navigator, 'getGamepads', {
        configurable: true,
        value: realGetGamepads,
      });
      mockLearningScreenState.sentenceMapMemoized = {};
    });

    it('puts the sentence meaning on the second line, right under the definition, once opened', () => {
      render(<LearningScreenReviewContentOnScreen />);
      expect(
        screen.queryByTestId('learning-screen-review-word-sentence-meaning'),
      ).not.toBeInTheDocument();

      held = [0, 5];
      step();
      held = [];
      step();

      const meaning = screen.getByTestId(
        'learning-screen-review-word-sentence-meaning',
      );
      expect(meaning).toHaveTextContent('How inaccurate are police shootings?');
      expect(meaning.previousElementSibling).toBe(
        screen.getByTestId('learning-screen-review-word-text'),
      );
      expect(screen.getByTestId('learning-screen-review-word-text')).toHaveTextContent(
        'police',
      );
    });

    it('shows the sentence meaning even when the word is not inside another saved word', () => {
      mockFetchData.wordsState = [{ id: 'word-2', surfaceForm: '警察', baseForm: '警察' }];
      render(<LearningScreenReviewContentOnScreen />);

      held = [0, 5];
      step();

      expect(
        screen.queryByTestId('learning-screen-review-word-containment'),
      ).not.toBeInTheDocument();
      expect(
        screen.getByTestId('learning-screen-review-word-sentence-meaning'),
      ).toHaveTextContent('How inaccurate are police shootings?');
    });

    it('falls back to loose clues with a gap chip when the word is not an exact run of pieces', () => {
      mockLearningScreenState.firstElIdInReview = 'word-3';
      mockLearningScreenState.firstWordDefinitionInReview =
        'police shooting is very inaccurate';
      mockLearningScreenState.firstWordInReviewDisplay = {
        surfaceForm: '警察射击很不准',
        baseForm: '警察射击很不准',
        contextId: 's1',
      } as never;
      render(<LearningScreenReviewContentOnScreen />);

      expect(
        screen.getByTestId('learning-screen-review-word-clue-count'),
      ).toHaveTextContent('(0/4)');

      held = [0, 5];
      step();

      const clues = screen.getAllByTestId('learning-screen-review-word-clue');
      expect(
        clues.map((clue) => clue.firstElementChild?.textContent),
      ).toEqual(['警察', '射击', '很', '不准']);
      expect(clues.map((clue) => clue.getAttribute('data-gap'))).toEqual([
        'false',
        'false',
        'true',
        'false',
      ]);
    });

    it('leaves the sentence meaning off when the word is the whole sentence', () => {
      mockLearningScreenState.firstElIdInReview = 'word-1';
      mockLearningScreenState.firstWordDefinitionInReview =
        'how inaccurate police shootings are';
      mockLearningScreenState.firstWordInReviewDisplay = {
        surfaceForm: '警察射击有多不准',
        baseForm: '警察射击有多不准',
        contextId: 's1',
      } as never;
      render(<LearningScreenReviewContentOnScreen />);

      held = [0, 5];
      step();

      expect(screen.getByTestId('learning-screen-review-word-clues')).toBeInTheDocument();
      expect(
        screen.queryByTestId('learning-screen-review-word-sentence-meaning'),
      ).not.toBeInTheDocument();
    });
  });

  it('hides a queued review word after leaving review mode', () => {
    mockLearningScreenState.isInReviewMode = false;
    mockLearningScreenState.firstElIdInReview = 'word-1';
    mockLearningScreenState.firstWordDefinitionInReview = 'a greeting';

    render(<LearningScreenReviewContentOnScreen />);

    expect(
      screen.queryByTestId('learning-screen-review-word-text'),
    ).not.toBeInTheDocument();
  });

  it('gives each snippet overlay line its own solid beige plate', () => {
    mockLearningScreenState.isInReviewMode = true;
    mockLearningScreenState.isSavedLoopPlayingState = 'snip-1';
    mockLearningScreenState.postSnippetsMemoized = [
      {
        id: 'snip-1',
        time: 10,
        targetLang: '你好',
        baseLang: 'hello',
        vocab: [
          { surfaceForm: '你', meaning: 'you' },
          { surfaceForm: '好', meaning: 'good' },
        ],
      },
    ];

    render(<LearningScreenReviewContentOnScreen />);

    const frame = screen.getByTestId('learning-screen-review-snippet-focus-text');
    expect(frame).not.toHaveClass('bg-amber-50');
    expect(frame).not.toHaveClass('bg-amber-50/80');

    const lines = screen.getAllByTestId('snippet-overlay-line');
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) {
      expect(line).toHaveClass('w-fit');
      expect(line).toHaveClass('bg-amber-100');
      expect(line).not.toHaveClass('bg-amber-50');
    }
  });

  it('puts the sentence meaning on the black review plate', () => {
    mockLearningScreenState.isInReviewMode = true;
    mockLearningScreenState.isSavedLoopPlayingState = 'snip-1';
    mockLearningScreenState.postSnippetsMemoized = [
      {
        id: 'snip-1',
        time: 10,
        targetLang: '你好',
        baseLang: 'hello',
        vocab: [],
      },
    ];
    mockLearningScreenState.sentenceMapMemoized = {
      'sentence-1': {
        time: 10,
        meaning: 'hello there',
      },
    };

    render(<LearningScreenReviewContentOnScreen />);

    const meaning = screen.getByTestId('snippet-review-overlay-meaning');
    expect(meaning).toHaveTextContent('hello there');
    expect(meaning).toHaveClass('bg-black/70');
    expect(meaning).toHaveClass('text-white');
    expect(meaning).not.toHaveClass('bg-amber-100');
  });

  it('dims the sentence, word, and snippet overlays while that review is in flight', () => {
    mockLearningScreenState.isInReviewMode = true;
    mockLearningScreenState.firstElIdInReview = 'sentence-1';
    mockLearningScreenState.postSentencesMemoized = [
      {
        id: 'sentence-1',
        targetLang: '你好',
        baseLang: 'hello',
      },
    ];
    publishReviewOverlayWait('other-item');
    const { rerender } = render(<LearningScreenReviewContentOnScreen />);
    expect(screen.queryByTestId('review-overlay-wait')).not.toBeInTheDocument();

    act(() => publishReviewOverlayWait('sentence-1'));
    const sentencePlate = screen
      .getByTestId('learning-screen-review-sentence-target-lang')
      .parentElement?.parentElement?.parentElement;
    const sentenceWait = screen.getByTestId('review-overlay-wait');
    expect(sentencePlate).toContainElement(sentenceWait);
    expect(sentenceWait).toHaveClass('inset-0', 'items-center', 'justify-center');
    expect(sentencePlate).toHaveClass('opacity-60');
    expect(sentencePlate).toHaveAttribute('data-review-wait', 'on');

    mockLearningScreenState.postSentencesMemoized = [];
    mockLearningScreenState.firstElIdInReview = 'word-1';
    mockLearningScreenState.firstWordDefinitionInReview = 'a greeting';
    act(() => publishReviewOverlayWait('word-1'));
    rerender(<LearningScreenReviewContentOnScreen />);
    const wordPlate = screen.getByTestId('learning-screen-review-word-text')
      .parentElement?.parentElement;
    expect(wordPlate).toContainElement(screen.getByTestId('review-overlay-wait'));
    expect(wordPlate).toHaveClass('opacity-60');
    expect(wordPlate).toHaveClass('max-w-[66.666%]');

    mockLearningScreenState.firstWordDefinitionInReview = null;
    mockLearningScreenState.isSavedLoopPlayingState = 'snip-1';
    mockLearningScreenState.postSnippetsMemoized = [
      {
        id: 'snip-1',
        time: 10,
        targetLang: '你好',
        baseLang: 'hello',
        vocab: [],
      },
    ];
    act(() => publishReviewOverlayWait('snip-1'));
    rerender(<LearningScreenReviewContentOnScreen />);
    expect(screen.getByTestId('review-overlay-wait')).toBeInTheDocument();
    expect(
      screen.getByTestId('learning-screen-review-snippet-focus-text'),
    ).toHaveClass('opacity-60');
  });
});
