/** @jest-environment node */
import {
  chmod,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { draftFile, startDraft } from '../uploadDrafts/drafts';
import { GET, POST } from './route';

const key = 'JyJGBINzLZc-french';
let dir: string;
const at = (...parts: string[]) => path.join(dir, ...parts);
const video = () => at('public', 'youtube-video', 'JyJGBINzLZc.mp4');
const original = () =>
  at('public', 'youtube-video-original', 'JyJGBINzLZc.mp4');
const put = async (file: string, text: string) => {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, text);
};
/** Stands in for the tool's Python: gets the same arguments. */
const tool = async (script: string) => {
  const python = at('tool', '.venv', 'bin', 'python');
  await put(python, `#!/bin/sh\nvideo=$3; original=$5; status=$7\n${script}\n`);
  await chmod(python, 0o755);
};
const report = (state: string, extra = '') =>
  `echo "{\\"state\\":\\"${state}\\",\\"progress\\":0.5,\\"pid\\":$$,\\"updatedAt\\":$(date +%s)000${extra}}" > "$status"`;
const base = 'http://localhost:3000/api/reframeVideo';
const get = async () =>
  (await (await GET(new Request(`${base}?key=${key}`))).json()).status;
const post = async (action: string, headers = {}) => {
  const res = await POST(
    new Request(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({ key, action }),
    }),
  );
  return { code: res.status, ...(await res.json()) };
};
const until = async (state: string) => {
  for (let i = 0; i < 100; i++) {
    const status = await get().catch(() => null);
    if (status?.state === state) return status;
    await new Promise((resolve) => setTimeout(resolve, 30));
  }
  throw Error(`never ${state}: ${JSON.stringify(await get())}`);
};
beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'reframe-test-'));
  jest.spyOn(process, 'cwd').mockReturnValue(dir);
  process.env.REFRAME_DIR = at('tool');
  await startDraft({
    form: {
      url: 'https://youtu.be/JyJGBINzLZc',
      title: 'Demo',
      language: 'french',
    },
    transcript: [],
    publicUrl: '/youtube/JyJGBINzLZc.mp3',
    formatSelectionRequired: false,
    singlePerson: true,
  });
  await put(video(), 'untouched');
});
afterEach(async () => {
  jest.restoreAllMocks();
  delete process.env.REFRAME_DIR;
  await rm(dir, { recursive: true, force: true });
});

test('runs the tool in the background, then can go back to the original', async () => {
  await tool(
    `${report('detecting')}\nsleep 0.2\nmkdir -p "$(dirname "$original")"; ln "$video" "$original"; rm "$video"; echo reframed > "$video"\n${report('done')}`,
  );
  expect(await get()).toBeNull();
  expect((await post('start')).status.state).toBe('queued');
  await until('done');
  expect(await readFile(video(), 'utf8')).toBe('reframed\n');
  expect((await post('original')).status.state).toBe('original');
  expect(await readFile(video(), 'utf8')).toBe('untouched');
  expect(await readFile(original(), 'utf8')).toBe('untouched');
});
test('a second start joins the running job', async () => {
  await tool(
    `echo run >> "${at('runs')}"\n${report('detecting')}\nsleep 0.5\n${report('done')}`,
  );
  await post('start');
  await until('detecting');
  expect((await post('start')).status.state).toBe('detecting');
  expect((await post('original')).status.state).toBe('detecting');
  await until('done');
  expect(await readFile(at('runs'), 'utf8')).toBe('run\n');
});
test('a job that dies reads as an error, and can be retried', async () => {
  await tool(`${report('rendering')}\nexit 9`);
  await post('start');
  expect((await until('error')).error).toMatch(/interrupted/);
  await tool(report('done'));
  await post('start');
  await until('done');
});
test('a tool that never reports says where its log is', async () => {
  await tool('echo broken >&2; exit 1');
  await post('start');
  expect((await until('error')).error).toContain(draftFile(key, 'reframe.log'));
});
test('says how to set the tool up, and guards the route', async () => {
  expect((await post('start')).status).toMatchObject({
    state: 'error',
    error: expect.stringContaining('setup.sh'),
  });
  expect((await post('start', { origin: 'https://evil.test' })).code).toBe(403);
  expect((await post('delete')).code).toBe(400);
});
