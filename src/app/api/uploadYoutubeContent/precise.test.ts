/** @jest-environment node */
import { POST } from './route';
import { db } from './firebase-admin-init';
import { uploadAudioCloudflare, uploadVideoCloudflare } from '@/app/shared-apis/upload-audio-cloudflare';
jest.mock('@/app/shared-apis/upload-audio-cloudflare', () => ({
  uploadAudioCloudflare: jest.fn(async () => true),
  uploadVideoCloudflare: jest.fn(async () => true),
}));
jest.mock('./firebase-admin-init', () => ({ db: { ref: jest.fn() } }));
const row = {
  id: 'one',
  targetLang: '好',
  baseLang: 'OK',
  time: 0.123,
  endTime: 0.456,
  vocab: [
    {
      surfaceForm: '好',
      meaning: 'OK',
      transliteration: 'hǎo',
      time: 0.124,
      endTime: 0.451,
      startEstimated: false,
      endEstimated: true,
    },
  ],
};
const request = (language = 'chinese', transcript: unknown[] = [row]) =>
  new Request('http://localhost/api/uploadYoutubeContent', {
    method: 'POST',
    body: JSON.stringify({
      language,
      url: 'https://www.youtube.com/watch?v=qNd8f5jxMcc',
      title: 'test',
      publicAudioUrl: '/youtube/a.mp3',
      publicVideoUrl: '/youtube-video/a.mp4',
      transcript,
    }),
  });
test.each(['chinese', 'french', 'japanese', 'arabic'])(
  'mocked save and reload %s',
  async (language) => {
    const precise = language === 'chinese';
    const transcript = precise
      ? [row]
      : [{ id: 'two', time: 1, targetLang: 'text', baseLang: '' }];
    let stored = '';
    (db.ref as jest.Mock).mockReturnValue({
      once: async () => ({ exists: () => false }),
      set: async (data: unknown) => {
        stored = JSON.stringify(data);
      },
    });
    expect((await POST(request(language, transcript))).status).toBe(200);
    expect(JSON.parse(stored).content).toEqual(transcript);
  },
);

test('stores under the YouTube video ID', async () => {
  let path = '';
  (db.ref as jest.Mock).mockImplementation((ref: string) => {
    path = ref;
    return { once: async () => ({ exists: () => false }), set: async () => {} };
  });
  expect((await POST(request())).status).toBe(200);
  expect(path).toBe('chinese/content/qNd8f5jxMcc');
});

test('refuses a video that already exists before uploading media', async () => {
  (uploadAudioCloudflare as jest.Mock).mockClear();
  (db.ref as jest.Mock).mockReturnValue({
    once: async () => ({ exists: () => true }),
    set: async () => {},
  });
  expect((await POST(request())).status).toBe(409);
  expect(uploadAudioCloudflare).not.toHaveBeenCalled();
});

test('saves the content but says so when the video is not uploaded', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  (db.ref as jest.Mock).mockReturnValue({
    once: async () => ({ exists: () => false }),
    set: jest.fn(),
  });
  expect((await (await POST(request())).json()).videoWarning).toBeUndefined();
  const failures = [async () => false, async () => { throw Error('offline'); }];
  for (const failure of failures) {
    (uploadVideoCloudflare as jest.Mock).mockImplementationOnce(failure);
    const res = await POST(request());
    expect(res.status).toBe(200);
    expect((await res.json()).videoWarning).toBe(
      'The video was not uploaded. Add public/youtube-video/a.mp4 to R2 as chinese-video/test.mp4',
    );
  }
});
