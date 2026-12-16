/** @jest-environment node */
import { POST } from './route';
import { db } from './firebase-admin-init';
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
      url: 'url',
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
