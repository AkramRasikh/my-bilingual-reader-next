const VIDEO_ID = /^[\w-]{11}$/;

/**
 * The 11-character video ID of a YouTube URL (watch?v=, youtu.be/, /shorts/,
 * /embed/, /live/), or null when the URL has none.
 */
export const getYoutubeVideoId = (url?: string | null): string | null => {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^(www|m|music)\./, '');
    let candidate: string | null = null;
    if (host === 'youtu.be') {
      candidate = parsed.pathname.split('/')[1] ?? null;
    } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      candidate =
        parsed.searchParams.get('v') ??
        parsed.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1] ??
        null;
    }
    return candidate && VIDEO_ID.test(candidate) ? candidate : null;
  } catch {
    return null;
  }
};
