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
let reframes: string[];
let reframeStatus: Record<string, unknown> | null;
beforeEach(() => {
  Object.defineProperty(window.crypto, 'randomUUID', {
    value: randomUUID,
    configurable: true,
  });
  localStorage.clear();
  puts = [];
  downloads = [];
  reframes = [];
  reframeStatus = null;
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
    if (target.startsWith('/api/reframeVideo')) {
      if (init) {
        const { action } = JSON.parse(init.body as string);
        reframes.push(action);
        reframeStatus =
          action === 'start'
            ? { state: 'detecting', progress: 0.42 }
            : { state: 'original', progress: 0 };
      }
      return json({ status: reframeStatus });
    }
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

describe('single person video', () => {
  beforeEach(() => {
    draft.source = { ...(draft.source as object), singlePerson: true };
  });
  const save = () => screen.getByRole('button', { name: 'Upload to DB' });

  test('starts reframing once, and blocks saving until it ends', async () => {
    open();
    await resume();
    await screen.findByText(/Finding the speaker… 42%/);
    expect(reframes).toEqual(['start']);
    expect(save()).toBeDisabled();
    reframeStatus = { state: 'done', progress: 1 };
    await screen.findByText(/Video reframed/, undefined, { timeout: 4000 });
    expect(save()).toBeEnabled();
    expect(reframes).toEqual(['start']);
  });
  test('after a failure the original can be uploaded or the reframe retried', async () => {
    reframeStatus = { state: 'error', progress: 0, error: 'It broke.' };
    open();
    await resume();
    expect(await screen.findByText(/It broke\./)).toBeInTheDocument();
    expect(save()).toBeEnabled();
    fireEvent.click(screen.getByText('Retry reframe'));
    await screen.findByText(/Finding the speaker/);
    expect(reframes).toEqual(['start']);
  });
  test('a finished reframe can be swapped for the original', async () => {
    reframeStatus = { state: 'done', progress: 1 };
    open();
    await resume();
    fireEvent.click(await screen.findByText('Use original video'));
    expect(
      await screen.findAllByText(/Using the original video/),
    ).not.toHaveLength(0);
    expect(reframes).toEqual(['original']);
  });
  test('media fetched again is reframed again, whatever the old status', async () => {
    reframeStatus = { state: 'done', progress: 1 };
    draft.mediaMissing = true;
    open();
    await resume();
    await screen.findByText(/Finding the speaker/);
    expect(downloads[0]).toMatchObject({ singlePerson: true, mediaOnly: true });
    expect(reframes).toEqual(['start']);
  });
});
test('other uploads never touch reframing', async () => {
  open();
  await resume();
  expect(screen.queryByLabelText('Reframing')).toBeNull();
  expect(reframes).toEqual([]);
});
test('slugifies an edited title on blur or Enter', () => {
  open();
  const title = screen.getByLabelText('Title');
  fireEvent.focus(title);
  fireEvent.change(title, { target: { value: 'My First Video!' } });
  fireEvent.blur(title);
  expect(title).toHaveValue('my-first-video');
  fireEvent.focus(title);
  fireEvent.change(title, { target: { value: 'Second One' } });
  fireEvent.keyDown(title, { key: 'Enter' });
  expect(title).toHaveValue('second-one');
  fireEvent.change(title, { target: { value: '日本語' } });
  fireEvent.blur(title);
  expect(title).toHaveValue('日本語');
  expect(screen.getByText('Use English letters or numbers.')).toBeInTheDocument();
});
test('leaves an untouched resumed title alone', async () => {
  open();
  await resume();
  const title = screen.getByLabelText('Title');
  fireEvent.focus(title);
  fireEvent.blur(title);
  expect(title).toHaveValue('Demo');
});
