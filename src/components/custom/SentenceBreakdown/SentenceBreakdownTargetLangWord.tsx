import clsx from 'clsx';
import { hiddenDefinitionStyle } from '@/app/hsk/hidden-hsk-levels';

const SentenceBreakdownTargetLangWord = ({
  color,
  wordIsSaved,
  surfaceForm,
  definitionHidden = false,
}) => {
  return (
    <span
      className={clsx(wordIsSaved && 'underline')}
      style={
        definitionHidden ? hiddenDefinitionStyle(color, wordIsSaved) : { color }
      }
    >
      {surfaceForm}
    </span>
  );
};

export default SentenceBreakdownTargetLangWord;
