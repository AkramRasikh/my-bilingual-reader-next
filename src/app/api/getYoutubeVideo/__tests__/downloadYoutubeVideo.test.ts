import { execa } from 'execa';
import { downloadYoutubeVideo } from '../downloadYoutubeVideo';
jest.mock('execa', () => ({ execa: jest.fn() }));
const run = execa as unknown as jest.Mock;
const tried = () => run.mock.calls.map((call) => call[1][1]);
beforeEach(() => {
  run.mockReset();
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

test('tries 1080p first only when asked, then the usual formats', async () => {
  const input = { outTemplate: 'x', url: 'url' };
  run.mockRejectedValue(Error('unavailable'));
  expect(await downloadYoutubeVideo(input)).toBe(false);
  expect(tried()).toEqual(['136+140', '18+18']);
  run.mockClear();
  run.mockRejectedValueOnce(Error('unavailable')).mockResolvedValue({});
  expect(await downloadYoutubeVideo({ ...input, highQuality: true })).toBe(
    true,
  );
  expect(tried()).toEqual(['137+140', '136+140']);
});
