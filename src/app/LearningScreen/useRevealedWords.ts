import { useState } from "react";
import type { BreakdownPiece } from "./ReviewSentenceOverlayText";

/**
 * Words with a hidden definition that were clicked to show it, until another
 * sentence comes up. A revealed word drops its level, so nothing hides it.
 */
export function useRevealedWords(
  sentenceKey: string,
  pieces: BreakdownPiece[],
) {
  const [state, setState] = useState({ sentenceKey, indexes: [] as number[] });
  const indexes = state.sentenceKey === sentenceKey ? state.indexes : [];

  return {
    pieces: indexes.length
      ? pieces.map((piece) =>
          indexes.includes(piece.index)
            ? {
                ...piece,
                hskLevel: null,
                jlptLevel: null,
                commonRank: null,
                revealed: true,
              }
            : piece,
        )
      : pieces,
    toggleRevealed: (index: number) =>
      setState({
        sentenceKey,
        indexes: indexes.includes(index)
          ? indexes.filter((item) => item !== index)
          : [...indexes, index],
      }),
  };
}
