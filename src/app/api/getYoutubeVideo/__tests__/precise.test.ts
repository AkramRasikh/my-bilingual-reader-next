/** @jest-environment node */
import { runYoutubeDownload } from '../runYoutubeDownload';
jest.mock('fs', () => ({ readdirSync: () => ['demo.mp3'] }));
jest.mock('fs/promises', () => ({
  mkdtemp: async () => '/tmp/fake',
  readdir: async () => [
    'video.zh-TW.srt',
    'video.ja.srt',
    'video.ar.srt',
    'video.fr.srt',
  ],
  readFile: async () =>
    '1\n00:00:13,213 --> 00:00:13,847\n大家好 我是阿達\n\n2\n00:00:13,947 --> 00:00:14,481\n我是康康',
}));
jest.mock('../downloadYoutubeAudio', () => ({
  downloadYoutubeAudio: async () => true,
}));
jest.mock('../downloadYoutubeVideo', () => ({
  downloadYoutubeVideo: async () => true,
}));
jest.mock('../downloadBaseLangMachineSubs', () => ({
  downloadBaseLangHumanSubs: async () => true,
}));
jest.mock('../downloadTargetLangSubs', () => ({
  downloadTargetLangSubs: async () => true,
}));
jest.mock('../listYoutubeFormats', () => ({
  listYoutubeFormats: async () => [],
}));
const get = (language: string, precise: boolean) =>
  runYoutubeDownload({ language, precise, url: 'sample', title: 'demo' });
test.each(['french', 'arabic', 'japanese', 'chinese'])(
  'legacy grouping preserved for %s',
  async (language) => {
    const { body } = await get(language, language !== 'chinese');
    expect(body.sourceCues).toBeUndefined();
    expect(body.transcript).toMatchObject([{ time: 13 }]);
  },
);
test('Chinese opt-in keeps raw cues and normalized exact intervals', async () => {
  const { body } = await get('chinese', true);
  expect(body.sourceCues?.[0].rawText).toBe('大家好 我是阿達');
  expect(body.transcript).toMatchObject([
    { targetLang: '大家好我是阿达', time: 13.213, endTime: 13.847 },
    { time: 13.947, endTime: 14.481 },
  ]);
});
