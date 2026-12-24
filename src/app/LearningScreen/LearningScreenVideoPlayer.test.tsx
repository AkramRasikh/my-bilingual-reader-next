import { act, fireEvent, render, screen } from '@testing-library/react';
import { chinese } from '@/app/languages';
import LearningScreenVideoPlayer from './LearningScreenVideoPlayer';
import { startCaptionDrag } from './captionPosition';

const mockLearningScreenState = {
  ref: { current: null },
  handleTimeUpdate: jest.fn(),
  handleLoadedMetadata: jest.fn(),
  setIsVideoPlaying: jest.fn(),
  threeSecondLoopState: null as number | null,
  handleSaveSnippet: undefined,
  overlappingTextMemoized: null,
  isSavedLoopPlayingState: null as string | null,
  isVideoPlaying: true,
  setThreeSecondLoopState: jest.fn(),
  currentTime: 0,
  mediaDuration: 10,
  loopTranscriptState: [] as Array<{ id: string }>,
};

jest.mock('./useLearningScreen', () => () => mockLearningScreenState);
jest.mock('./LearningScreenThreeSecondLoopEl', () => () => null);
jest.mock('./LearningScreenReviewContentOnScreen', () => () => null);
jest.mock('./LearningScreenPlaybackCaptions', () => () => null);
jest.mock('./LearningScreenOverlayWordRail', () => () => null);
jest.mock('./LearningScreenSnippetCoverageDot', () => () => null);

function renderPlayer() {
  return render(
    <LearningScreenVideoPlayer
      url='https://example.com/video.mp4'
      languageSelectedState={chinese}
      isRightPanelOpen={false}
    />,
  );
}

describe('LearningScreenVideoPlayer sentence loop indicator', () => {
  beforeEach(() => {
    mockLearningScreenState.threeSecondLoopState = null;
    mockLearningScreenState.isSavedLoopPlayingState = null;
    mockLearningScreenState.isVideoPlaying = true;
    mockLearningScreenState.loopTranscriptState = [];
  });

  it('shows a compact spinning loop mark and the sentence count', () => {
    mockLearningScreenState.loopTranscriptState = [
      { id: 'sentence-1' },
      { id: 'sentence-2' },
      { id: 'sentence-3' },
    ];

    renderPlayer();

    const indicator = screen.getByTestId(
      'learning-screen-sentence-loop-indicator',
    );
    expect(indicator).toHaveClass('gap-0.5', 'ml-[15px]');
    const icon = indicator.querySelector('svg');
    expect(icon).toHaveClass('size-3.5', 'animate-spin');
    expect(
      screen.getByTestId('learning-screen-sentence-loop-count'),
    ).toHaveTextContent('3');
    expect(document.querySelector('.text-amber-600')).not.toBeInTheDocument();
  });

  it('keeps the loop mark still while playback is paused', () => {
    mockLearningScreenState.isVideoPlaying = false;
    mockLearningScreenState.loopTranscriptState = [{ id: 'sentence-1' }];

    renderPlayer();

    expect(
      screen
        .getByTestId('learning-screen-sentence-loop-indicator')
        .querySelector('svg'),
    ).not.toHaveClass('animate-spin');
    expect(
      screen.getByTestId('learning-screen-sentence-loop-count'),
    ).toHaveTextContent('1');
  });

  it('stays hidden for a timed snippet loop', () => {
    mockLearningScreenState.threeSecondLoopState = 12;
    mockLearningScreenState.isSavedLoopPlayingState = 'snip-1';

    renderPlayer();

    expect(
      screen.queryByTestId('learning-screen-sentence-loop-indicator'),
    ).not.toBeInTheDocument();
    expect(document.querySelector('.text-amber-600')).toBeInTheDocument();
    expect(document.querySelector('.text-amber-600')).toHaveClass(
      'animate-spin',
    );
  });

  it('sits beside the amber spinner when a saved snippet and sentence loops are both active', () => {
    mockLearningScreenState.threeSecondLoopState = 12;
    mockLearningScreenState.isSavedLoopPlayingState = 'snip-1';
    mockLearningScreenState.loopTranscriptState = [
      { id: 'sentence-1' },
      { id: 'sentence-2' },
    ];

    renderPlayer();

    const spinner = document.querySelector('.text-amber-600');
    const indicator = screen.getByTestId(
      'learning-screen-sentence-loop-indicator',
    );
    expect(spinner).toBeInTheDocument();
    expect(indicator).not.toHaveClass('ml-[15px]');
    expect(indicator.parentElement).toContainElement(spinner?.parentElement ?? null);
    expect(
      screen.getByTestId('learning-screen-sentence-loop-count'),
    ).toHaveTextContent('2');
  });
});

if (typeof DOMRect === 'undefined') {
  globalThis.DOMRect = class {
    constructor(
      public left: number,
      public top: number,
      public width: number,
      public height: number,
    ) {}
    get right() {
      return this.left + this.width;
    }
    get bottom() {
      return this.top + this.height;
    }
  } as unknown as typeof DOMRect;
}

describe('caption position', () => {
  it('can be reset beside the video once the caption was dragged', () => {
    const { container } = renderPlayer();
    const reset = screen.getByRole('button', { name: 'Reset caption position' });
    expect(reset).toBeDisabled();

    // Stand-in for a caption plate, which is mocked away here.
    const plate = document.createElement('div');
    const area = container.querySelector<HTMLElement>('[data-video-area]')!;
    plate.dataset.captionPlate = '';
    area.appendChild(plate);
    const box = (left: number, top: number, width: number, height: number) =>
      () => new DOMRect(left, top, width, height);
    area.getBoundingClientRect = box(0, 0, 1000, 500);
    plate.getBoundingClientRect = box(300, 400, 400, 50);
    const drag = (dx: number, dy: number) =>
      act(() => {
        startCaptionDrag({
          button: 0,
          pointerId: 1,
          clientX: 500,
          clientY: 420,
          currentTarget: plate,
        } as unknown as React.PointerEvent<HTMLElement>);
        for (const type of ['pointermove', 'pointerup']) {
          window.dispatchEvent(
            Object.assign(new Event(type), {
              pointerId: 1,
              clientX: 500 + dx,
              clientY: 420 + dy,
            }),
          );
        }
      });

    drag(100, -200);
    expect(localStorage.getItem('caption-position')).toBe('{"x":10,"y":-40}');
    expect(reset).toBeEnabled();

    fireEvent.click(reset);
    expect(localStorage.getItem('caption-position')).toBeNull();
    expect(reset).toBeDisabled();

    // Never past the edges of the video.
    drag(5000, 5000);
    expect(localStorage.getItem('caption-position')).toBe('{"x":30,"y":10}');
    fireEvent.click(reset);
  });
});

describe('caption text size control', () => {
  it('scales the caption text and remembers the choice', () => {
    localStorage.clear();
    const { unmount } = renderPlayer();
    const area = document.querySelector('video')?.parentElement;
    expect(area?.style.getPropertyValue('--caption-scale')).toBe('1.25');

    fireEvent.click(screen.getByRole('button', { name: 'Larger caption text' }));
    expect(screen.getByTestId('caption-text-size-percent').textContent).toBe(
      '150',
    );
    expect(area?.style.getPropertyValue('--caption-scale')).toBe('1.5');

    unmount();
    renderPlayer();
    expect(screen.getByTestId('caption-text-size-percent').textContent).toBe(
      '150',
    );
    for (let step = 0; step < 6; step += 1) {
      fireEvent.click(
        screen.getByRole('button', { name: 'Smaller caption text' }),
      );
    }
    expect(screen.getByTestId('caption-text-size-percent').textContent).toBe(
      '75',
    );
    expect(
      screen.getByRole('button', { name: 'Smaller caption text' }),
    ).toBeDisabled();
    localStorage.clear();
  });
});
