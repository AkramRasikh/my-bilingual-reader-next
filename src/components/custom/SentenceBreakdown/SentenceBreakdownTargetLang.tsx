import getColorByIndex from '@/utils/get-color-by-index';
import SentenceBreakdownHover from './SentenceBreakdownHover';
import SentenceBreakdownTargetLangWord from './SentenceBreakdownTargetLangWord';
import { arabic, chinese, isTrimmedLang } from '@/app/languages';
import clsx from 'clsx';
import { useHiddenHskLevels } from '@/app/hsk/hidden-hsk-levels';
import { useIsDefinitionHidden } from '@/app/word-levels/hidden-definitions';
import { pinyinByWord, WordWithPinyin } from '@/app/hsk/word-pinyin';

const SentenceBreakdownTargetLang = ({
  vocab,
  thisSentencesSavedWords,
  handleSaveFunc,
  handleAddIndexToArr,
  handleOnMouseExit,
  languageSelectedState,
  handleBreakdownSentence,
  showPinyin,
}) => {
  const hiddenHskLevels = useHiddenHskLevels();
  const isDefinitionHidden = useIsDefinitionHidden();
  const isArabic = languageSelectedState === arabic;
  const addSpace = !isTrimmedLang(languageSelectedState);
  const readings =
    showPinyin && languageSelectedState === chinese
      ? pinyinByWord(vocab, hiddenHskLevels)
      : [];

  return (
    <ul
      data-testid='sentence-breakdown-target-lang'
      className={clsx('flex flex-wrap', isArabic ? 'text-right' : '')}
      dir={isArabic ? 'rtl' : 'ltr'}
    >
      {vocab.map((word, index) => {
        const { surfaceForm, meaning, sentenceId } = word;
        const wordIsSaved = thisSentencesSavedWords?.some(
          (item) =>
            item.surfaceForm === surfaceForm || item.baseForm === surfaceForm,
        );

        const color = getColorByIndex(index);
        const definitionHidden = isDefinitionHidden(word);

        return (
          <li
            key={index}
            id={`vocab-${index}`}
            onMouseEnter={() => handleAddIndexToArr(index)}
            onMouseLeave={() => handleOnMouseExit(index)}
          >
            <WordWithPinyin reading={readings[index]} color={color}>
              {wordIsSaved ? (
                <SentenceBreakdownTargetLangWord
                  color={color}
                  wordIsSaved={wordIsSaved}
                  surfaceForm={surfaceForm}
                  definitionHidden={definitionHidden}
                />
              ) : (
                <SentenceBreakdownHover
                  handleSaveFunc={handleSaveFunc}
                  surfaceForm={surfaceForm}
                  meaning={meaning}
                  color={color}
                  wordIsSaved={wordIsSaved}
                  handleBreakdownSentence={handleBreakdownSentence}
                  sentenceId={sentenceId}
                  definitionHidden={definitionHidden}
                />
              )}
            </WordWithPinyin>
            {addSpace && '\u00A0'}
          </li>
        );
      })}
    </ul>
  );
};

export default SentenceBreakdownTargetLang;
