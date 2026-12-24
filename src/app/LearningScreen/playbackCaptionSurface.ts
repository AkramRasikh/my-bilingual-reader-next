/**
 * Text size of captions and the sentence under review: 16px at 100%, set with
 * the A−/A+ control beside the player. Everything inside is sized in em, so it
 * all scales together.
 */
export const CAPTION_TEXT_SIZE_CLASS =
  'text-[length:calc(1rem*var(--caption-scale,1))]';

export const PLAYBACK_CAPTION_PLATE_CLASS =
  'rounded-md bg-black/70 text-center text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]';

export const PLAYBACK_CAPTION_SECONDARY_TEXT_CLASS = 'text-white/80';

export const SNIPPET_OVERLAY_PLATE_CLASS =
  'rounded-md bg-amber-100 text-center text-foreground shadow-[0_2px_10px_rgba(0,0,0,0.35)]';

export const SNIPPET_OVERLAY_LINE_CLASS = `mx-auto block w-fit max-w-full px-2 py-0.5 ${SNIPPET_OVERLAY_PLATE_CLASS}`;

export const SNIPPET_OVERLAY_MEANING_LINE_CLASS = `mx-auto block w-fit max-w-full px-2 py-0.5 text-[9px] leading-tight ${PLAYBACK_CAPTION_PLATE_CLASS}`;
