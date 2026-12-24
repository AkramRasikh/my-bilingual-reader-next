import { GripVertical } from "lucide-react";
import { startCaptionDrag } from "./captionPosition";

/** Strip on a sentence's left edge: grab it to move the sentence around. */
export default function CaptionDragHandle({
  hasBreakdown,
  markTestId,
}: {
  hasBreakdown: boolean;
  markTestId: string;
}) {
  return (
    <span
      data-testid="caption-drag-handle"
      title="Drag to move"
      onPointerDown={startCaptionDrag}
      className="pointer-events-auto absolute inset-y-0 left-0 z-10 flex w-[1.25em] cursor-grab touch-none flex-col items-center justify-center gap-[0.15em] leading-none opacity-70 select-none hover:opacity-100 active:cursor-grabbing"
    >
      {hasBreakdown ? (
        <span
          data-testid={markTestId}
          className="text-[0.625em] leading-none"
          aria-hidden
        >
          🧱
        </span>
      ) : null}
      <GripVertical className="size-[0.875em]" aria-hidden />
    </span>
  );
}
