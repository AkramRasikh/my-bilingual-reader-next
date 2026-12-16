import { getYoutubeVideoId } from './youtube-video-id';

describe('getYoutubeVideoId', () => {
  it.each([
    'https://www.youtube.com/watch?v=qNd8f5jxMcc',
    'https://youtube.com/watch?v=qNd8f5jxMcc&t=42s',
    'https://m.youtube.com/watch?v=qNd8f5jxMcc',
    'https://youtu.be/qNd8f5jxMcc?si=abc',
    'https://www.youtube.com/shorts/qNd8f5jxMcc',
    'https://www.youtube.com/embed/qNd8f5jxMcc',
    'https://www.youtube.com/live/qNd8f5jxMcc',
  ])('reads %s', (url) => {
    expect(getYoutubeVideoId(url)).toBe('qNd8f5jxMcc');
  });

  it.each([
    undefined,
    '',
    'not a url',
    'https://www.youtube.com/watch',
    'https://www.youtube.com/watch?v=short',
    'https://example.com/watch?v=qNd8f5jxMcc',
  ])('rejects %s', (url) => {
    expect(getYoutubeVideoId(url)).toBeNull();
  });
});
