import { RefObject, useEffect } from 'react';
import { findActiveLineId } from '../utils/precise-timing';

/**
 * `timeupdate` fires only about 4 times a second, so with exact line
 * intervals a caption could appear or clear up to 250 ms late. While playing,
 * this samples the media every frame and pushes the time into state only when
 * the active line changes (a start, an end or a gap), not on every frame.
 */
export const usePreciseBoundaryClock = ({
  ref,
  content,
  enabled,
  isPlaying,
  setCurrentTime,
}: {
  ref: RefObject<HTMLVideoElement | HTMLAudioElement | null>;
  content: { id: string; time: number; endTime?: number }[];
  enabled: boolean;
  isPlaying: boolean;
  setCurrentTime: (time: number) => void;
}) => {
  useEffect(() => {
    if (!enabled || !isPlaying) return;
    let frame = 0;
    let lastLineId: string | null = null;
    const tick = () => {
      const media = ref.current;
      if (media) {
        const time = media.currentTime;
        const lineId = findActiveLineId(content, time);
        if (lastLineId !== null && lineId !== lastLineId) {
          setCurrentTime(time);
        }
        lastLineId = lineId;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [enabled, isPlaying, content, ref, setCurrentTime]);
};
