import { execa } from 'execa';
import { isYoutubeFormatId } from './youtubeFormats';

const ytDlpErrorMessage = (err: unknown) => {
  const stderr =
    err && typeof err === 'object' && 'stderr' in err
      ? String(err.stderr ?? '')
      : '';
  const trimmed = stderr.trim();
  if (trimmed) return trimmed.slice(-800);
  return err instanceof Error ? err.message : 'Video download failed';
};

export const downloadYoutubeVideo = async ({
  outTemplate,
  url,
  videoFormatId,
  audioFormatId,
  highQuality = false,
}: {
  outTemplate: string;
  url: string;
  videoFormatId?: string;
  audioFormatId?: string;
  /** Try 1080p before 720p. */
  highQuality?: boolean;
}) => {
  if (videoFormatId || audioFormatId) {
    if (
      !isYoutubeFormatId(videoFormatId) ||
      !isYoutubeFormatId(audioFormatId)
    ) {
      throw new Error('Invalid video or audio format id');
    }

    try {
      await execa(
        'yt-dlp',
        [
          '-f',
          videoFormatId === audioFormatId ? videoFormatId : `${videoFormatId}+${audioFormatId}`,
          '--no-playlist',
          '--merge-output-format',
          'mp4',
          '--remux-video',
          'mp4',
          '-o',
          outTemplate,
          url,
        ],
        { stdout: 'pipe', stderr: 'pipe' },
      );
    } catch (err) {
      throw new Error(ytDlpErrorMessage(err));
    }
    return true;
  }

  const choices = [...(highQuality ? ['137+140'] : []), '136+140', '18+18'];
  for (const formats of choices) {
    try {
      await execa('yt-dlp', ['-f', formats, '-o', outTemplate, url], {
        stdio: 'inherit',
      });
      return true;
    } catch (err) {
      console.error(`Failed with ${formats}:`, err);
    }
  }
  return false;
};
