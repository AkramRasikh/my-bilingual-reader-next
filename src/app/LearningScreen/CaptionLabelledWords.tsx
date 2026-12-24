'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import type { WordLevels } from '@/app/word-levels/hidden-definitions';
import { isTrimmedLang, type LanguageEnum } from '@/app/languages';
import { readingsByWord } from '@/app/word-levels/word-readings';
import getColorByIndex from '@/utils/get-color-by-index';
import {
  LABEL_SPACING,
  layoutRow,
  shortDefinition,
  splitRows,
  type PlacedLabel,
  type RowLayout,
} from './caption-label-layout';
import {
  BreakdownPiece,
  BreakdownSavedWord,
  BreakdownWord,
} from './ReviewSentenceOverlayText';

/** Line heights of a label's English and pinyin, in em of the Chinese. */
const ENGLISH_HEIGHT = 14 / 16;
const PINYIN_HEIGHT = 12 / 16;
const ENGLISH_SIZE = 0.75;
const PINYIN_SIZE = 0.625;
/** Share of the player a caption may fill, as in the plate's max width. */
const PLATE_SHARE = 0.9;

type Row = RowLayout & { words: number[] };

/** Real rendered widths, measured outside the (animated) caption. */
function createMeasurer(font: string, fontSize: number) {
  const host = document.createElement('div');
  host.style.cssText =
    'position:absolute;left:0;top:0;visibility:hidden;white-space:pre;pointer-events:none';
  host.style.fontFamily = font;
  host.style.fontSize = `${fontSize}px`;
  document.body.appendChild(host);

  const render = (text: string, size: number) => {
    const span = document.createElement('span');
    span.style.fontSize = `${size}em`;
    span.textContent = text;
    host.replaceChildren(span);
    return span;
  };
  const width = (text: string, size: number) =>
    render(text, size).getBoundingClientRect().width;

  return {
    chinese: (text: string) => width(text, 1),
    english: (text: string) => width(text, ENGLISH_SIZE),
    pinyin: (text: string) => width(text, PINYIN_SIZE),
    cutWidths: (text: string) => {
      const ellipsis = width('…', ENGLISH_SIZE);
      const node = render(text, ENGLISH_SIZE).firstChild;
      if (!node || !document.createRange().getBoundingClientRect) return [];
      const range = document.createRange();
      return Array.from({ length: text.length }, (_, index) => {
        range.setStart(node, 0);
        range.setEnd(node, index + 1);
        return range.getBoundingClientRect().width + ellipsis;
      });
    },
    remove: () => host.remove(),
  };
}

function horizontalInset(element: HTMLElement) {
  const style = getComputedStyle(element);
  return [
    style.paddingLeft,
    style.paddingRight,
    style.borderLeftWidth,
    style.borderRightWidth,
  ].reduce((sum, value) => sum + (parseFloat(value) || 0), 0);
}

/** Changes whenever web fonts finish loading. */
function useFontVersion() {
  const [version, setVersion] = useState(0);
  useLayoutEffect(() => {
    const fonts = document.fonts;
    if (!fonts?.addEventListener) return;
    const bump = () => setVersion((current) => current + 1);
    fonts.addEventListener('loadingdone', bump);
    return () => fonts.removeEventListener('loadingdone', bump);
  }, []);
  return version;
}

function CaptionLabel({
  label,
  color,
  levelHeight,
}: {
  label: PlacedLabel;
  color: string;
  levelHeight: number;
}) {
  const edge = label.side === 'above' ? 'bottom' : 'top';
  const distance = (label.level - 1) * levelHeight;

  return (
    <>
      {label.level > 1 ? (
        <span
          data-testid='caption-label-stem'
          className='pointer-events-none absolute left-0 w-[max(1px,0.0625em)]'
          style={{ [edge]: '100%', height: `${distance}em`, backgroundColor: color }}
        />
      ) : null}
      <span
        data-testid='caption-label'
        data-side={label.side}
        data-level={label.level}
        data-changes={label.changes.join(' ') || undefined}
        className={`pointer-events-none absolute left-0 flex items-start whitespace-pre select-none ${
          // Pinyin always faces the Chinese: under the English above the line,
          // over it below the line.
          label.side === 'above' ? 'flex-col' : 'flex-col-reverse'
        }`}
        style={{ [edge]: `calc(100% + ${distance}em)`, color }}
      >
        <span
          data-testid='caption-label-english'
          style={{
            fontSize: `${ENGLISH_SIZE}em`,
            lineHeight: ENGLISH_HEIGHT / ENGLISH_SIZE,
          }}
        >
          {label.english}
        </span>
        {label.pinyin ? (
          <span
            data-testid='caption-label-pinyin'
            className='opacity-75'
            style={{
              fontSize: `${PINYIN_SIZE}em`,
              lineHeight: PINYIN_HEIGHT / PINYIN_SIZE,
            }}
          >
            {label.pinyin}
          </span>
        ) : null}
      </span>
    </>
  );
}

/**
 * The Chinese, Japanese or French line of a caption, with each visible definition starting exactly
 * at its word's left edge, above or below it.
 */
const CaptionLabelledWords = ({
  pieces,
  languageSelectedState,
  isDefinitionHidden,
  testId,
  wordsState,
  onSavePiece,
  sentenceId,
  activeIndex,
  onToggleRevealed,
}: {
  pieces: BreakdownPiece[];
  languageSelectedState?: string;
  isDefinitionHidden: (word: WordLevels) => boolean;
  testId: string;
  wordsState?: BreakdownSavedWord[];
  onSavePiece?: (
    isGoogle: boolean,
    surfaceForm: string,
    meaning: string,
  ) => void;
  sentenceId?: string;
  activeIndex: number;
  onToggleRevealed?: (index: number) => void;
}) => {
  const rootRef = useRef<HTMLSpanElement>(null);
  // Text size follows the player, so it can change with either dimension.
  const [size, setSize] = useState({ player: 0, font: 16 });
  const [rows, setRows] = useState<Row[]>([]);
  const fontVersion = useFontVersion();
  const addSpace = !isTrimmedLang((languageSelectedState ?? '') as LanguageEnum);
  // One label level: English and any pinyin stacked. Spaced languages have no reading.
  const levelHeight = ENGLISH_HEIGHT + (addSpace ? 0 : PINYIN_HEIGHT);

  // Pieces are rebuilt on every playback tick; their content rarely changes.
  const content = JSON.stringify(
    pieces.map((piece) => ({
      surfaceForm: piece.surfaceForm,
      transliteration: piece.transliteration,
      romaji: piece.romaji,
      definition: isDefinitionHidden(piece) ? '' : (piece.meaning ?? ''),
    })),
  );

  useLayoutEffect(() => {
    const root = rootRef.current;
    const area = root?.closest<HTMLElement>('[data-caption-area]');
    if (!root || !area) return;
    const update = () => {
      const player = area.clientWidth - horizontalInset(area);
      const font = parseFloat(getComputedStyle(root).fontSize) || 16;
      setSize((current) =>
        current.player === player && current.font === font
          ? current
          : { player, font },
      );
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(area);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const words = JSON.parse(content) as {
      surfaceForm: string;
      transliteration?: string;
      romaji?: string;
      definition: string;
    }[];
    const plate = root.closest<HTMLElement>('[data-caption-id], [data-caption-role]');
    const limit =
      size.player > 0
        ? size.player * PLATE_SHARE - (plate ? horizontalInset(plate) : 0)
        : Infinity;

    const measurer = createMeasurer(
      getComputedStyle(root).fontFamily,
      size.font,
    );
    try {
      const readings = readingsByWord(words, languageSelectedState);
      const widths = words.map(({ surfaceForm }) =>
        measurer.chinese(addSpace ? `${surfaceForm}\u00A0` : surfaceForm),
      );
      const character = measurer.chinese('中');
      setRows(
        splitRows(widths, limit).map((row) => ({
          words: row,
          ...layoutRow(
            row.map((index) => {
              const full = words[index].definition;
              return {
                width: widths[index],
                label: full
                  ? {
                      full,
                      short: shortDefinition(full),
                      pinyin: readings[index] ?? '',
                    }
                  : undefined,
              };
            }),
            measurer,
            limit,
            character,
            (LABEL_SPACING * size.font) / 16,
          ),
        })),
      );
    } finally {
      measurer.remove();
    }
  }, [content, size, fontVersion, languageSelectedState, addSpace]);

  // Until the first measurement (before paint) show the plain words.
  const shownRows: Pick<Row, 'words' | 'gaps' | 'labels' | 'levels' | 'width'>[] =
    rows.length > 0
      ? rows
      : [
          {
            words: pieces.map((_, index) => index),
            gaps: [],
            labels: [],
            levels: { above: 0, below: 0 },
            width: 0,
          },
        ];

  return (
    <span
      ref={rootRef}
      data-testid={testId}
      className='mx-auto block w-fit text-left'
    >
      {shownRows.map((row, rowIndex) => (
        <span
          key={rowIndex}
          className='block'
          style={{
            width: row.width || undefined,
            paddingTop: `${row.levels.above * levelHeight}em`,
            paddingBottom: `${row.levels.below * levelHeight}em`,
          }}
        >
          <span data-caption-line className='relative flex whitespace-pre'>
            {row.words.map((index, position) => {
              const piece = pieces[index];
              if (!piece) return null;
              const label = row.labels[position];
              return (
                <span
                  key={`${piece.surfaceForm}-${piece.index}`}
                  data-caption-word
                  className='relative shrink-0'
                  style={{ marginLeft: row.gaps[position] || undefined }}
                >
                  <BreakdownWord
                    piece={piece}
                    active={piece.index === activeIndex}
                    definitionHidden={isDefinitionHidden(piece)}
                    addSpace={addSpace}
                    wordsState={wordsState}
                    onSavePiece={onSavePiece}
                    sentenceId={sentenceId}
                    onToggleRevealed={onToggleRevealed}
                  />
                  {label ? (
                    <CaptionLabel
                      label={label}
                      color={getColorByIndex(piece.index)}
                      levelHeight={levelHeight}
                    />
                  ) : null}
                </span>
              );
            })}
          </span>
        </span>
      ))}
    </span>
  );
};

export default CaptionLabelledWords;
