import { fireEvent, render, screen } from '@testing-library/react';
import { pinyin } from 'pinyin-pro';
import { chinese, japanese } from '@/app/languages';
import ReviewSentenceOverlayText, {
  ColoredPhraseBreakdown,
} from './ReviewSentenceOverlayText';
import {
  PLAYBACK_CAPTION_PLATE_CLASS,
  PLAYBACK_CAPTION_SECONDARY_TEXT_CLASS,
} from './playbackCaptionSurface';

const vocab = [
  { meaning: 'really want to', surfaceForm: '好想' },
  { meaning: 'at', surfaceForm: '在' },
  { meaning: 'on-site', surfaceForm: '现场' },
];

describe('ReviewSentenceOverlayText', () => {
  it('shows the plain sentence and English when there is no breakdown', () => {
    render(
      <ReviewSentenceOverlayText
        targetLang='好想在现场'
        baseLang='I really want to see it'
        showEnglish
        languageSelectedState={chinese}
      />,
    );

    const target = screen.getByTestId(
      'learning-screen-review-sentence-target-lang',
    );
    expect(target).toHaveTextContent('好想在现场');
    expect(target).toHaveClass('text-white');
    const base = screen.getByTestId('learning-screen-review-sentence-base-lang');
    expect(base).toHaveTextContent('I really want to see it');
    expect(base).toHaveClass(PLAYBACK_CAPTION_SECONDARY_TEXT_CLASS);
    expect(
      screen.queryByTestId('word-pinyin'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('sentence-breakdown-hover-trigger'),
    ).not.toBeInTheDocument();
  });

  it('shows the sentence meaning in place of the base language', () => {
    render(
      <ReviewSentenceOverlayText
        targetLang='好想在现场'
        baseLang='I really want to see it'
        meaning='I really want to be there'
        showEnglish
        languageSelectedState={chinese}
      />,
    );

    expect(
      screen.getByTestId('learning-screen-review-sentence-base-lang'),
    ).toHaveTextContent('I really want to be there');
    expect(screen.queryByText('I really want to see it')).not.toBeInTheDocument();
  });

  it('keeps the base language when meaning is unavailable', () => {
    render(
      <ReviewSentenceOverlayText
        targetLang='好想在现场'
        baseLang='I really want to see it'
        meaning='n/a'
        showEnglish
        languageSelectedState={chinese}
      />,
    );

    expect(
      screen.getByTestId('learning-screen-review-sentence-base-lang'),
    ).toHaveTextContent('I really want to see it');
  });

  it('keeps a broken-down sentence plain until it is opened', () => {
    render(
      <ReviewSentenceOverlayText
        targetLang='好想在现场'
        baseLang='I really want to see it'
        showEnglish
        vocab={vocab}
        sentenceStructure='好想 + 在 + 现场'
        languageSelectedState={chinese}
      />,
    );

    expect(
      screen.getByTestId('learning-screen-review-sentence-target-lang'),
    ).toHaveTextContent('好想在现场');
    expect(
      screen.queryByTestId('word-pinyin'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('learning-screen-review-sentence-word-meanings'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('sentence-breakdown-hover-trigger'),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('caption-drag-handle')).toContainElement(
      screen.getByTestId('learning-screen-review-sentence-breakdown-mark'),
    );
  });

  it('shows a hidden definition while its word is clicked open', () => {
    render(
      <ReviewSentenceOverlayText
        targetLang='我在'
        baseLang='I am here'
        showEnglish
        vocab={[
          { surfaceForm: '我', meaning: 'me', hskLevel: 1 },
          { surfaceForm: '在', meaning: 'at', hskLevel: 1 },
        ]}
        sentenceStructure='subject + verb'
        languageSelectedState={chinese}
        showBreakdown
        sentenceId='sentence-1'
        onSaveWord={jest.fn()}
      />,
    );
    expect(screen.queryByText('me')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('我'));
    expect(screen.getByText('me')).toBeInTheDocument();
    expect(screen.getAllByTestId('word-pinyin')).toHaveLength(1);
    expect(screen.queryByText('at')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('我'));
    expect(screen.queryByText('me')).not.toBeInTheDocument();
  });

  it('shows colored pieces, pinyin, then English for a broken-down Chinese sentence', () => {
    render(
      <ReviewSentenceOverlayText
        targetLang='好想在现场'
        baseLang='I really want to see it'
        showEnglish
        vocab={vocab}
        sentenceStructure='好想 + 在 + 现场'
        languageSelectedState={chinese}
        showBreakdown
      />,
    );

    const target = screen.getByTestId(
      'learning-screen-review-sentence-target-lang',
    );
    expect(screen.getByText('好想')).toHaveStyle({ color: '#1f77b4' });
    expect(screen.getByText('在')).toHaveStyle({ color: '#ff7f0e' });

    // Each word's pinyin sits directly under it, in the same colour.
    const readings = screen.getAllByTestId('word-pinyin');
    expect(readings).toHaveLength(3);
    expect(readings[0]).toHaveStyle({ color: '#1f77b4' });
    expect(readings[0].textContent).toBe(
      pinyin('好想', { toneType: 'symbol', separator: '\u2009' }),
    );
    expect(readings[0].previousElementSibling).toHaveTextContent('好想');
    expect(readings[1]).toHaveStyle({ color: '#ff7f0e' });
    expect(readings[1].previousElementSibling).toHaveTextContent('在');
    const meanings = screen.getByTestId(
      'learning-screen-review-sentence-word-meanings',
    );
    expect(target.nextElementSibling).toBe(meanings);
    expect(meanings).toHaveTextContent('really want to');
    expect(meanings.nextElementSibling).toHaveAttribute(
      'data-testid',
      'learning-screen-review-sentence-base-lang',
    );
    expect(
      screen.getByTestId('learning-screen-review-sentence-breakdown-mark'),
    ).toHaveTextContent('🧱');
  });

  it('saves a broken-down word with DeepSeek or Google', () => {
    const onSaveWord = jest.fn();
    render(
      <ReviewSentenceOverlayText
        targetLang='好想在现场'
        baseLang='I really want to see it'
        showEnglish
        vocab={vocab}
        sentenceStructure='好想 + 在 + 现场'
        languageSelectedState={chinese}
        showBreakdown
        sentenceId='sentence-1'
        time={12}
        originalContext='Video title'
        onSaveWord={onSaveWord}
      />,
    );

    const triggers = screen.getAllByTestId('sentence-breakdown-hover-trigger');
    expect(triggers).toHaveLength(3);
    expect(triggers[0].parentElement).toHaveClass('pointer-events-auto');

    fireEvent.touchStart(triggers[0]);
    fireEvent.click(screen.getByTestId('breakdown-save-word-deepseek-button'));
    expect(onSaveWord).toHaveBeenCalledWith({
      highlightedWord: '好想',
      highlightedWordSentenceId: 'sentence-1',
      contextSentence: '好想在现场',
      meaning: 'really want to',
      isGoogle: false,
      originalContext: 'Video title',
      time: 12,
    });

    fireEvent.touchStart(triggers[1]);
    fireEvent.click(screen.getByTestId('breakdown-save-word-google-button'));
    expect(onSaveWord).toHaveBeenCalledWith({
      highlightedWord: '在',
      highlightedWordSentenceId: 'sentence-1',
      contextSentence: '好想在现场',
      meaning: 'at',
      isGoogle: true,
      originalContext: 'Video title',
      time: 12,
    });
  });

  it('keeps the opened breakdown meaning when English is hidden', () => {
    render(
      <ReviewSentenceOverlayText
        targetLang='好想在现场'
        baseLang='I really want to see it'
        meaning='I really want to be there'
        showEnglish={false}
        vocab={vocab}
        sentenceStructure='好想 + 在 + 现场'
        languageSelectedState={chinese}
        showBreakdown
      />,
    );

    expect(
      screen.getByTestId('learning-screen-review-sentence-base-lang'),
    ).toHaveTextContent('I really want to be there');
    expect(screen.queryByText('I really want to see it')).not.toBeInTheDocument();
  });

  it('hides the base language on an opened breakdown when meaning is unavailable and English is hidden', () => {
    render(
      <ReviewSentenceOverlayText
        targetLang='好想在现场'
        baseLang='I really want to see it'
        meaning='n/a'
        showEnglish={false}
        vocab={vocab}
        sentenceStructure='好想 + 在 + 现场'
        languageSelectedState={chinese}
        showBreakdown
      />,
    );

    expect(
      screen.queryByTestId('learning-screen-review-sentence-base-lang'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('I really want to see it')).not.toBeInTheDocument();
  });

  it('hides the sentence meaning until the breakdown is opened when English is hidden', () => {
    render(
      <ReviewSentenceOverlayText
        targetLang='好想在现场'
        baseLang='I really want to see it'
        meaning='I really want to be there'
        showEnglish={false}
        vocab={vocab}
        sentenceStructure='好想 + 在 + 现场'
        languageSelectedState={chinese}
      />,
    );

    expect(
      screen.queryByTestId('learning-screen-review-sentence-base-lang'),
    ).not.toBeInTheDocument();
  });

  it('underlines a saved breakdown word and leaves off its add buttons', () => {
    render(
      <ReviewSentenceOverlayText
        targetLang='好想在现场'
        baseLang='I really want to see it'
        showEnglish={false}
        vocab={vocab}
        sentenceStructure='好想 + 在 + 现场'
        languageSelectedState={chinese}
        showBreakdown
        sentenceId='sentence-1'
        wordsState={[{ baseForm: '在' }]}
        onSaveWord={jest.fn()}
      />,
    );

    expect(screen.getByText('在')).toHaveClass('underline');
    const triggers = screen.getAllByTestId('sentence-breakdown-hover-trigger');
    expect(triggers).toHaveLength(2);
    expect(triggers.map((trigger) => trigger.textContent)).toEqual([
      '好想',
      '现场',
    ]);
  });

  it('gives a breakdown chip the caption plate and keeps piece colors', () => {
    render(
      <ColoredPhraseBreakdown
        pieces={[
          { surfaceForm: '好想', index: 0 },
          { surfaceForm: '在', index: 1 },
        ]}
        languageSelectedState={chinese}
        testId='breakdown-chip'
        chip
      />,
    );

    const chip = screen.getByTestId('breakdown-chip');
    for (const className of PLAYBACK_CAPTION_PLATE_CLASS.split(' ')) {
      expect(chip).toHaveClass(className);
    }
    expect(screen.getByText('好想')).toHaveStyle({ color: '#1f77b4' });
  });

  it('hides pinyin for a non-Chinese breakdown', () => {
    render(
      <ReviewSentenceOverlayText
        targetLang='この発言'
        baseLang='this statement'
        showEnglish
        vocab={[{ meaning: 'this', surfaceForm: 'この' }]}
        sentenceStructure='この + 発言'
        languageSelectedState={japanese}
        showBreakdown
      />,
    );

    expect(
      screen.queryByTestId('word-pinyin'),
    ).not.toBeInTheDocument();
    expect(
      screen.getByTestId('learning-screen-review-sentence-base-lang'),
    ).toBeInTheDocument();
  });
});
