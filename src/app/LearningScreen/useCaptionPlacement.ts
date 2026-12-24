import { RefObject, useLayoutEffect } from "react";
import type { CaptionPosition } from "./captionPosition";

/**
 * Room kept under the Chinese at 16px text, scaled with it: two label levels,
 * two lines of English and the plate's own padding.
 */
export const SPACE_BELOW_CHINESE = 90;

/** Space that puts the (last) Chinese line at the same height every time. */
function spaceUnderPlate(plate: HTMLElement) {
  const lines = plate.querySelectorAll<HTMLElement>("[data-caption-line]");
  const line = lines[lines.length - 1];
  if (!line) return 0;
  // Fractional, so rounding can't nudge the line between subtitles. The
  // caption may be mid-animation, so undo any scale that is applied.
  const plateBox = plate.getBoundingClientRect();
  const ratio = plate.offsetHeight ? plateBox.height / plate.offsetHeight : 1;
  const animatedScale = Math.abs(ratio - 1) < 0.02 ? 1 : ratio;
  const used =
    (plateBox.bottom - line.getBoundingClientRect().bottom) /
    (animatedScale || 1);
  const scale = (parseFloat(getComputedStyle(plate).fontSize) || 16) / 16;
  return Math.max(0, SPACE_BELOW_CHINESE * scale - used);
}

/**
 * Keeps the Chinese line at one height whatever sits under it, and keeps a
 * plate that would stick out of the video (after dragging) inside it.
 */
export function useCaptionPlacement(
  plateRef: RefObject<HTMLElement | null>,
  anchorChinese: boolean,
  { x, y }: CaptionPosition,
) {
  useLayoutEffect(() => {
    const plate = plateRef.current;
    if (!plate) return;

    const place = () => {
      const space = anchorChinese ? spaceUnderPlate(plate) : 0;
      plate.style.marginBottom = `${space}px`;
      plate.style.left = "0px";

      const container = plate.offsetParent as HTMLElement | null;
      const video = container?.offsetParent;
      if (!container || !video) return;
      const top = container.offsetTop + plate.offsetTop;
      const bottom = top + plate.offsetHeight;
      const left = container.offsetLeft + plate.offsetLeft;
      const right = left + plate.offsetWidth;
      const nudge = (start: number, end: number, size: number) =>
        start < 0 ? -start : Math.min(0, size - end);
      const nudgeX = nudge(left, right, video.clientWidth);
      const nudgeY = nudge(top, bottom, video.clientHeight);
      plate.style.left = `${nudgeX}px`;
      plate.style.marginBottom = `${space - nudgeY}px`;
      plate.dataset.nudgeX = `${nudgeX}`;
      plate.dataset.nudgeY = `${nudgeY}`;
    };

    place();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(place);
    observer.observe(plate);
    const video = (plate.offsetParent as HTMLElement | null)?.offsetParent;
    if (video) observer.observe(video);
    return () => observer.disconnect();
  }, [plateRef, anchorChinese, x, y]);
}
