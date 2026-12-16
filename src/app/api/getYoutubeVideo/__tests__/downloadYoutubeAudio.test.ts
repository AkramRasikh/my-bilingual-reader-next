import { execa } from 'execa';
import { downloadYoutubeAudio } from '../downloadYoutubeAudio';
jest.mock('execa', () => ({ execa: jest.fn() }));

test('automatic selection avoids Android, preserving legacy and explicit formats', async () => {
  const input = { outTemplate: 'sample', url: 'url' };
  await downloadYoutubeAudio({ ...input, automaticClient: true });
  await downloadYoutubeAudio(input);
  await downloadYoutubeAudio({
    ...input,
    audioFormatId: '140',
    automaticClient: true,
  });
  const calls = (execa as unknown as jest.Mock).mock.calls;
  expect(calls[0][1]).toContain('bestaudio/best');
  expect(calls[0][1]).not.toContain('--extractor-args');
  expect(calls[1][1]).toContain('youtube:player_client=android');
  expect(calls[2][1]).toContain('140');
  expect(calls[2][1]).not.toContain('bestaudio/best');
});
