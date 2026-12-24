import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  useSyncExternalStore,
} from "react";

/** How far the sentence was dragged, in percent of the video's width/height. */
export type CaptionPosition = { x: number; y: number };

export const CAPTION_POSITION_KEY = "caption-position";
const HOME: CaptionPosition = { x: 0, y: 0 };

const listeners = new Set<() => void>();
let position: CaptionPosition | null = null;

function read() {
  if (position) return position;
  position = HOME;
  try {
    const saved = JSON.parse(
      localStorage.getItem(CAPTION_POSITION_KEY) ?? "null",
    );
    if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) {
      position = { x: saved.x, y: saved.y };
    }
  } catch {
    // Unreadable position: start from the default place.
  }
  return position;
}

export function moveCaption(next: CaptionPosition) {
  position = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useCaptionPosition() {
  return useSyncExternalStore(subscribe, read, () => HOME);
}

export function resetCaptionPosition() {
  localStorage.removeItem(CAPTION_POSITION_KEY);
  moveCaption(HOME);
}

/** Shifts a box that is positioned against the video by the dragged amount. */
export function captionPositionStyle(
  { x, y }: CaptionPosition,
  bottom = "0px",
): CSSProperties | undefined {
  if (!x && !y) return undefined;
  return {
    left: `${x}%`,
    right: `${-x}%`,
    bottom: `calc(${bottom} + ${-y}%)`,
  };
}

const within = (value: number, min: number, max: number) =>
  Math.max(Math.min(min, 0), Math.min(Math.max(max, 0), value));

/**
 * Pointer handler for the grab handle on a caption: drags its plate around the
 * video, never past the edges.
 */
export function startCaptionDrag(event: ReactPointerEvent<HTMLElement>) {
  if (event.button !== 0) return;
  const plate = event.currentTarget.closest<HTMLElement>(
    "[data-caption-plate]",
  );
  const video = plate?.closest("[data-video-area]");
  if (!plate || !video) return;

  const area = video.getBoundingClientRect();
  const box = plate.getBoundingClientRect();
  const { x, y } = read();
  // Start from where the plate is shown, which may be nudged into the video.
  const fromX = x + (Number(plate.dataset.nudgeX ?? 0) / area.width) * 100;
  const fromY = y + (Number(plate.dataset.nudgeY ?? 0) / area.height) * 100;
  const { clientX, clientY, pointerId } = event;
  let dragged = false;

  const onMove = (moveEvent: PointerEvent) => {
    if (moveEvent.pointerId !== pointerId) return;
    dragged = true;
    const dx = within(
      moveEvent.clientX - clientX,
      area.left - box.left,
      area.right - box.right,
    );
    const dy = within(
      moveEvent.clientY - clientY,
      area.top - box.top,
      area.bottom - box.bottom,
    );
    moveCaption({
      x: fromX + (dx / area.width) * 100,
      y: fromY + (dy / area.height) * 100,
    });
  };
  const stop = (endEvent: PointerEvent) => {
    if (endEvent.pointerId !== pointerId) return;
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", stop);
    window.removeEventListener("pointercancel", stop);
    if (dragged) {
      localStorage.setItem(CAPTION_POSITION_KEY, JSON.stringify(read()));
    }
  };
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", stop);
  window.addEventListener("pointercancel", stop);
}
