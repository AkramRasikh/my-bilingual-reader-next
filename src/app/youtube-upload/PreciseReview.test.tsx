import { render, screen, fireEvent } from '@testing-library/react';
import { randomUUID } from 'node:crypto';
import { parseCues, type Batch } from '@/lib/transcript-processing/pipeline';
import PreciseReview from './PreciseReview';
import { useYoutubeUpload } from './YoutubeUploadProvider';
jest.mock('./YoutubeUploadProvider', () => ({ useYoutubeUpload: jest.fn() }));

test('review, regroup, edit, and restore a draft without publishing', () => {
  Object.defineProperty(window.crypto, 'randomUUID', {
    value: randomUUID,
    configurable: true,
  });
  const sourceCues = parseCues(
    '1\n00:00:13,213 --> 00:00:13,847\n大家好\n\n2\n00:00:13,947 --> 00:00:14,481\n嗯',
  );
  const setPreciseProgress = jest.fn();
  let saved: Batch[] | null = null;
  (useYoutubeUpload as jest.Mock).mockImplementation(() => ({
    reframe: { pending: false },
    savedBatches: saved,
    saveBatches: (next: Batch[]) => {
      saved = next;
    },
    sourceCues,
    publicAudioUrlState: '/youtube/test.mp3',
    setPreciseProgress,
  }));
  const { unmount } = render(<PreciseReview />);
  expect(setPreciseProgress).toHaveBeenLastCalledWith({
    rows: 2,
    toReview: 2,
    unanalysed: 2,
    busy: false,
  });
  expect(screen.getByText('Save reviewed transcript')).toBeInTheDocument();
  fireEvent.click(screen.getAllByText('Merge with next')[0]);
  expect(screen.getByText('大家好嗯')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Split after'), {
    target: { value: '3' },
  });
  fireEvent.change(screen.getAllByLabelText('baseLang')[0], {
    target: { value: 'Hello everyone' },
  });
  unmount();
  render(<PreciseReview />);
  expect(screen.getByText('Hello everyone')).toBeInTheDocument();
  expect(screen.getByText('▶ 13.947 – 14.481')).toBeInTheDocument();
});
