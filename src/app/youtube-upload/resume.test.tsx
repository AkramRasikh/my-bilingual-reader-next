import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { randomUUID } from 'node:crypto';
import {
  assemble,
  parseCues,
  windows,
} from '@/lib/transcript-processing/pipeline';
import YoutubeUploadContainer from './YoutubeUploadContainer';
import { YoutubeUploadProvider } from './YoutubeUploadProvider';
jest.mock('../Providers/FetchDataProvider', () => ({
  useFetchData: () => ({
    dispatchContent: jest.fn(),
    setToastMessageState: jest.fn(),
  }),
}));
jest.mock('./YoutubeUploadIframe', () => () => null);

const url = 'https://www.youtube.com/watch?v=JyJGBINzLZc';
const form = { url, title: 'Demo', language: 'french' };
const key = 'JyJGBINzLZc-french';
const summary = {
  key,
  form,
  precise: false,
  lines: 2,
  translated: 1,
  uploaded: false,
  updatedAt: '2026-12-23T10:00:00.000Z',
};
const row = (id: string, targetLang: string, baseLang = '') => ({
  id,
  targetLang,
  baseLang,
  time: 1,
});
let draft: Record<string, unknown>;
let puts: any[];
let downloads: any[];
beforeEach(() => {
  Object.defineProperty(window.crypto, 'randomUUID', {
    value: randomUUID,
    configurable: true,
  });
  localStorage.clear();
  puts = [];
  downloads = [];
  draft = {
    key,
    source: {
      form,
      transcript: [row('a', 'Bonjour'), row('b', 'Salut')],
      publicUrl: '/youtube/x.mp3',
      formatSelectionRequired: false,
    },
    progress: {
      transcript: [row('a', 'Bonjour', 'Hello there'), row('b', 'Salut')],
    },
    uploaded: false,
    mediaMissing: false,
  };
  global.fetch = jest.fn(async (target: string, init?: RequestInit) => {
    const json = (body: unknown) => ({ ok: true, json: async () => body });
    if (init?.method === 'PUT') {
      puts.push(JSON.parse(init.body as string));
      return json({ saved: true });
    }
    if (target === '/api/uploadDrafts') return json({ drafts: [summary] });
    if (target.startsWith('/api/uploadDrafts?key=')) return json(draft);
    if (target === '/api/getYoutubeVideo') {
      downloads.push(JSON.parse(init!.body as string));
      return json({ formatSelectionRequired: false });
    }
    return json({ title: 'Video' });
  }) as unknown as typeof fetch;
});
const open = () =>
  render(
    <YoutubeUploadProvider>
      <YoutubeUploadContainer />
    </YoutubeUploadProvider>,
  );
const resume = async () => {
  fireEvent.click(await screen.findByLabelText('Resume Demo'));
  await screen.findByText('Resumed your saved progress.');
};

test('resumes a normal upload without downloading, then saves new edits', async () => {
  open();
  await resume();
  expect(screen.getByDisplayValue(url)).toBeInTheDocument();
  expect(screen.getByText(/Hello there/)).toBeInTheDocument();
  expect(downloads).toEqual([]);
  expect(puts).toEqual([]);
  fireEvent.change(screen.getByPlaceholderText(/Paste translated text/), {
    target: { value: '@@1@@ Hi' },
  });
  fireEvent.click(screen.getByText('Apply'));
  await waitFor(() => expect(puts).toHaveLength(1));
  expect(puts[0]).toMatchObject({
    key,
    progress: { transcript: [{ baseLang: 'Hello there' }, { baseLang: 'Hi' }] },
  });
  expect(puts[0].progress.transcript[0].originalIndex).toBeUndefined();
});
test('resumes a precise upload with its analysed batches', async () => {
  const cues = parseCues(
    '1\n00:00:01,000 --> 00:00:02,000\nBonjour à tous.',
    undefined,
    'french',
  );
  const batches = windows(cues, 'french').map((b) => ({
    ...b,
    rows: assemble(b).map((r) => ({
      ...r,
      baseLang: 'Hello everyone',
      review: undefined,
    })),
  }));
  draft.source = {
    ...(draft.source as object),
    sourceCues: cues,
    transcript: assemble({ cues }),
  };
  draft.progress = { batches };
  open();
  await resume();
  expect(screen.getByText('Hello everyone')).toBeInTheDocument();
  fireEvent.change(screen.getAllByLabelText('baseLang')[0], {
    target: { value: 'Hi all' },
  });
  await waitFor(() => expect(puts).toHaveLength(1));
  expect(puts[0].progress.batches[0].rows[0].baseLang).toBe('Hi all');
});
test('fetches only the media when the files were deleted', async () => {
  draft.mediaMissing = true;
  open();
  await resume();
  expect(downloads).toEqual([{ ...form, mediaOnly: true }]);
  expect(screen.getByText(/Hello there/)).toBeInTheDocument();
});
test('starting over asks first', async () => {
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);
  open();
  await resume();
  fireEvent.click(screen.getByText('Start over'));
  expect(confirm).toHaveBeenCalled();
  expect(downloads).toEqual([]);
});
