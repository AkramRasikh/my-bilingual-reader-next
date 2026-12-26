import { render, screen, fireEvent } from '@testing-library/react';
import { randomUUID } from 'node:crypto';
import { assemble, parseCues, type Batch } from '@/lib/transcript-processing/pipeline';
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
    untranslated: 2,
    untried: 2,
    busy: false,
  });
  expect(screen.getByText('Prepare transcript')).toBeInTheDocument();
  fireEvent.click(screen.getAllByText('Merge with next')[0]);
  expect(screen.getAllByText('大家好嗯')).not.toHaveLength(0);
  fireEvent.change(screen.getByLabelText('Split after'), {
    target: { value: '3' },
  });
  fireEvent.change(screen.getAllByLabelText('baseLang')[0], {
    target: { value: 'Hello everyone' },
  });
  unmount();
  render(<PreciseReview />);
  expect(screen.getAllByLabelText('English translation')[0]).toHaveValue(
    'Hello everyone',
  );
  expect(screen.getByText('▶ 13.947 – 14.481')).toBeInTheDocument();
});

describe('what the panel asks of the user', () => {
  const uploadContentToDb = jest.fn();
  let saved: Batch[];
  const show = (rows: { baseLang: string; review?: string }[]) => {
    Object.defineProperty(window.crypto, 'randomUUID', {
      value: randomUUID,
      configurable: true,
    });
    uploadContentToDb.mockReset();
    const sourceCues = parseCues(
      rows
        .map((_, i) => `${i + 1}\n00:00:0${i},000 --> 00:00:0${i},900\n好${i}`)
        .join('\n\n'),
    );
    saved = [
      {
        cues: sourceCues,
        tokens: [],
        rows: assemble({ cues: sourceCues }).map((r, i) => ({
          ...r,
          review: undefined,
          ...rows[i],
        })),
      },
    ];
    (useYoutubeUpload as jest.Mock).mockImplementation(() => ({
      reframe: { pending: false },
      savedBatches: saved,
      saveBatches: (next: Batch[]) => void (saved = next),
      sourceCues,
      publicAudioUrlState: '/youtube/test.mp3',
      setPreciseProgress: jest.fn(),
      setLoading: jest.fn(),
      uploadContentToDb,
    }));
    render(<PreciseReview />);
  };

  test('a failed line blocks the upload until it has English', () => {
    show([{ baseLang: 'Good' }, { baseLang: '', review: 'Error: failed' }]);
    expect(screen.getByText('1 line needs a translation')).toBeInTheDocument();
    expect(screen.queryByText('Upload video')).toBeNull();
    expect(screen.getByText('Looks fine')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('English translation'), {
      target: { value: 'Fine' },
    });
    expect(screen.getByText('Ready to upload')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Looks fine'));
    expect(screen.queryByLabelText('Lines to check')).toBeNull();
    fireEvent.click(screen.getByText('Upload video'));
    expect(
      uploadContentToDb.mock.calls[0][0].map((r: any) => r.baseLang),
    ).toEqual(['Good', 'Fine']);
  });

  test('a note on a translated line does not block the upload', () => {
    show([{ baseLang: 'Good', review: 'Some words are missing' }]);
    expect(screen.getByText('Upload video')).toBeEnabled();
    expect(screen.getByLabelText('Lines to check')).toHaveTextContent(
      'Some words are missing',
    );
  });

  test('nothing to check: just the upload button', () => {
    show([{ baseLang: 'Good' }]);
    expect(screen.queryByLabelText('Lines to check')).toBeNull();
    expect(screen.getByText('Upload video')).toBeEnabled();
  });
});
