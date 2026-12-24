import { fireEvent, screen } from '@testing-library/react';
import {
  mockTitle,
  mockSelectedContent,
  renderWithProvider,
} from './test-helpers/test-utils';
import { mockGetOnLoadData } from './test-helpers/api-mocks';

jest.mock('../../Providers/useDataSaveToLocalStorage', () => () => {});

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    prefetch: jest.fn(),
  }),
  useSearchParams: () => ({
    get: (key: string) => (key === 'topic' ? mockTitle : null),
  }),
}));

const openWidthClass =
  'xl:w-[max(45rem,min(calc(100vw-41rem),calc((100dvh-20rem)*16/9)))]';
const closedWidthClass =
  'xl:w-[min(calc(100vw-10rem),calc((100dvh-11rem)*16/9))]';

beforeAll(() => {
  Object.defineProperty(HTMLMediaElement.prototype, 'duration', {
    configurable: true,
    get() {
      return 15;
    },
  });

  process.env.NEXT_PUBLIC_CLOUDFLARE_ASSETS_URL = 'https://mocked-url/';
});

beforeEach(() => {
  mockGetOnLoadData([mockSelectedContent], [], []);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('LearningScreen right panel toggle', () => {
  it('hides the transcript column and gives its width to the video', async () => {
    await renderWithProvider();

    const toggle = await screen.findByTestId('right-panel-toggle');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(toggle).toHaveAccessibleName('Show transcript panel');

    const videoColumn = screen.getByTestId('learning-screen-video-column');
    expect(screen.queryByTestId('transcript-tab-trigger')).not.toBeInTheDocument();
    expect(screen.queryByTestId('transcript-item-secondary')).not.toBeInTheDocument();
    expect(videoColumn).toHaveClass(closedWidthClass);
    expect(videoColumn).not.toHaveClass(openWidthClass);
    expect(toggle.nextElementSibling).toHaveAttribute(
      'data-testid',
      'closed-panel-review-filters',
    );
    expect(screen.getByTestId('closed-panel-review-mode')).toHaveAttribute(
      'data-review-mode',
      'off',
    );
    const wordsInReview = screen.getByTestId('closed-panel-words-toggle');
    const sentencesInReview = screen.getByTestId('closed-panel-sentences-toggle');
    const snippetsInReview = screen.getByTestId('closed-panel-snippets-toggle');
    expect(wordsInReview).toBeChecked();
    expect(sentencesInReview).toBeChecked();
    expect(snippetsInReview).toBeChecked();
    expect(wordsInReview).toBeDisabled();
    expect(sentencesInReview).toBeDisabled();
    expect(snippetsInReview).toBeDisabled();
    expect(wordsInReview.closest('.opacity-40')).not.toBeNull();
    expect(wordsInReview.nextElementSibling).toHaveTextContent('🔤 (0/0)');
    expect(sentencesInReview.nextElementSibling).toHaveTextContent('📝 (0/0)');
    expect(snippetsInReview.nextElementSibling).toHaveTextContent('✂️ (0/0)');

    fireEvent.click(wordsInReview);
    expect(wordsInReview).toBeChecked();

    const reviewSwitch = screen.getByTestId('closed-panel-review-switch');
    expect(reviewSwitch).not.toBeChecked();
    fireEvent.click(reviewSwitch);
    expect(reviewSwitch).toBeChecked();
    expect(screen.getByTestId('closed-panel-review-mode')).toHaveAttribute(
      'data-review-mode',
      'on',
    );
    expect(wordsInReview).toBeEnabled();
    expect(wordsInReview.closest('.opacity-100')).not.toBeNull();
    fireEvent.click(reviewSwitch);
    expect(reviewSwitch).not.toBeChecked();
    expect(wordsInReview).toBeDisabled();
    expect(videoColumn).toHaveClass(closedWidthClass);
    expect(videoColumn).not.toHaveClass(openWidthClass);

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(toggle).toHaveAccessibleName('Hide transcript panel');
    expect(toggle.previousElementSibling).toHaveAttribute(
      'data-testid',
      'content-meta-toggle',
    );
    expect(
      toggle.previousElementSibling?.previousElementSibling,
    ).toHaveAttribute('data-testid', 'breakdown-rules-toggle');
    expect(
      toggle.previousElementSibling?.previousElementSibling
        ?.previousElementSibling,
    ).toHaveTextContent('Total/Min');
    expect(screen.getByTestId('transcript-tab-trigger')).toBeInTheDocument();
    expect(screen.getByTestId('transcript-item-secondary')).toBeInTheDocument();
    expect(screen.queryByTestId('closed-panel-review-filters')).not.toBeInTheDocument();
    expect(videoColumn).toHaveClass(openWidthClass);
    expect(videoColumn).not.toHaveClass(closedWidthClass);

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByTestId('transcript-tab-trigger')).not.toBeInTheDocument();
    expect(screen.queryByTestId('transcript-item-secondary')).not.toBeInTheDocument();
    expect(videoColumn).toHaveClass(closedWidthClass);
    expect(videoColumn).not.toHaveClass(openWidthClass);
  });
});
