import clsx from 'clsx';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import useLearningScreen from './useLearningScreen';
import CountUpTimer from '@/components/custom/CountUpTimer';
import { chinese, french, japanese } from '@/app/languages';
import {
  FRENCH_COMMON_WORDS_OPTIONS,
  setHiddenFrenchCommonWords,
  useHiddenFrenchCommonWords,
} from '@/app/french/hidden-french-common-words';
import {
  HSK_LEVEL_OPTIONS,
  setHskLevelHidden,
  useHiddenHskLevels,
} from '@/app/hsk/hidden-hsk-levels';
import {
  JLPT_LEVEL_OPTIONS,
  setJlptLevelHidden,
  useHiddenJlptLevels,
} from '@/app/jlpt/hidden-jlpt-levels';

const toggleRowClass = 'grid grid-cols-[1.25rem_2rem] items-center gap-2';
const emojiClass =
  'flex size-5 shrink-0 items-center justify-center text-sm leading-none';

const HiddenLevelToggles = ({
  list,
  options,
  hiddenLevels,
  onChange,
}: {
  list: 'HSK' | 'JLPT';
  options: { level: number; label: string; name?: string }[];
  hiddenLevels: number[];
  onChange: (level: number, hidden: boolean) => void;
}) => {
  const id = list.toLowerCase();
  return (
    <div
      role='group'
      aria-labelledby={`${id}-definitions-label`}
      data-testid={`${id}-definitions-toggles`}
      className='flex flex-col gap-3 border-t pt-3'
    >
      <p
        id={`${id}-definitions-label`}
        className='w-[3.75rem] text-center text-[10px] leading-tight'
      >
        Hide {list} definitions
      </p>
      {options.map(({ level, label, name = label }) => (
        <div key={level} className={toggleRowClass}>
          <Label className='flex h-5 w-5 items-center justify-center text-xs leading-none whitespace-nowrap'>
            {label}
          </Label>
          <Switch
            checked={hiddenLevels.includes(level)}
            onCheckedChange={(hidden) => onChange(level, hidden)}
            data-testid={`${id}-${level}-switch`}
            aria-label={`Hide ${list} ${name} definitions`}
          />
        </div>
      ))}
    </div>
  );
};

/** One choice, so radio buttons, drawn like the switches around them. */
const HiddenCommonWordsChoice = () => {
  const hiddenCommonWords = useHiddenFrenchCommonWords();
  return (
    <div
      role='radiogroup'
      aria-labelledby='french-definitions-label'
      data-testid='french-definitions-toggles'
      className='flex flex-col gap-3 border-t pt-3'
      onKeyDown={(event) => {
        // Arrows pick another option here; elsewhere they move the loop.
        if (event.key.startsWith('Arrow')) event.stopPropagation();
      }}
    >
      <p
        id='french-definitions-label'
        className='w-[3.75rem] text-center text-[10px] leading-tight'
      >
        Hide common words
      </p>
      {FRENCH_COMMON_WORDS_OPTIONS.map(({ count, label, name }) => (
        <div
          key={count}
          className='grid grid-cols-[1.625rem_2rem] items-center gap-0.5'
        >
          <Label className='flex h-5 items-center justify-center text-[10px] leading-none tracking-tighter whitespace-nowrap'>
            {label}
          </Label>
          <span className='relative inline-flex h-[1.15rem] w-8'>
            <input
              type='radio'
              name='hidden-french-common-words'
              checked={hiddenCommonWords === count}
              onChange={() => setHiddenFrenchCommonWords(count)}
              onClick={(event) => {
                // After a mouse click, arrow keys go back to moving the loop.
                if (event.detail > 0) event.currentTarget.blur();
              }}
              data-testid={`french-${count}-radio`}
              aria-label={name}
              className='peer absolute inset-0 z-10 m-0 size-full cursor-pointer opacity-0'
            />
            <span
              aria-hidden
              className='bg-input peer-checked:bg-primary peer-focus-visible:ring-ring/50 dark:bg-input/80 dark:peer-checked:bg-primary absolute inset-0 rounded-full border border-transparent shadow-xs transition-all peer-focus-visible:ring-[3px]'
            />
            <span
              aria-hidden
              className='bg-background dark:bg-foreground dark:peer-checked:bg-primary-foreground absolute top-1/2 left-px size-4 -translate-y-1/2 rounded-full transition-transform peer-checked:translate-x-[calc(100%-2px)]'
            />
          </span>
        </div>
      ))}
    </div>
  );
};

const LearningScreenActionBarVideoControls = () => {
  const {
    onlyShowEngState,
    setOnlyShowEngState,
    elapsed,
    countUpTimerIsRunning,
    onCountUpTimerPress,
    trackCurrentState,
    setTrackCurrentState,
    isInReviewMode,
    isSlowAudioState,
    isHoldSlowerAudioState,
    handleToggleSlowAudio,
    autoSentenceBreakdownEnabled,
    setAutoSentenceBreakdownEnabled,
    showPlaybackCaptionsState,
    setShowPlaybackCaptionsState,
    showWordHintsState,
    setShowWordHintsState,
    isPreciseTiming,
    karaokeWordsState,
    setKaraokeWordsState,
    breakdownOpenByDefaultState,
    setBreakdownOpenByDefaultState,
    languageSelectedState,
  } = useLearningScreen();
  const hiddenHskLevels = useHiddenHskLevels();
  const hiddenJlptLevels = useHiddenJlptLevels();

  return (
    <div className='flex flex-col items-center gap-3'>
      <CountUpTimer
        elapsed={elapsed}
        isRunning={countUpTimerIsRunning}
        onTimerPress={onCountUpTimerPress}
      />
      <div className='flex flex-col gap-3'>
        <div className={toggleRowClass}>
          <Label data-testid='english-label' className={emojiClass}>
            🇬🇧
          </Label>
          <Switch
            checked={!onlyShowEngState}
            onCheckedChange={() => setOnlyShowEngState(!onlyShowEngState)}
            data-testid='english-switch'
          />
        </div>

        <div className={toggleRowClass}>
          <Label data-testid='track-current-label' className={emojiClass}>
            🔎
          </Label>
          <Switch
            checked={trackCurrentState}
            onCheckedChange={setTrackCurrentState}
            disabled={isInReviewMode}
            data-testid='track-current-switch'
          />
        </div>
        <div className={toggleRowClass}>
          <Label
            data-testid='slow-audio-label'
            data-slow-level={
              isHoldSlowerAudioState
                ? 'very-slow'
                : isSlowAudioState
                  ? 'slow'
                  : 'off'
            }
            className={clsx(
              emojiClass,
              'rounded-full',
              isHoldSlowerAudioState
                ? 'bg-red-500'
                : isSlowAudioState
                  ? 'bg-amber-400'
                  : 'bg-transparent',
            )}
          >
            🐢
          </Label>
          <Switch
            checked={isSlowAudioState}
            onCheckedChange={handleToggleSlowAudio}
            data-testid='slow-audio-switch'
          />
        </div>
        <div className={toggleRowClass}>
          <Label
            data-testid='auto-sentence-breakdown-label'
            className={emojiClass}
          >
            🧱
          </Label>
          <Switch
            checked={!isInReviewMode && autoSentenceBreakdownEnabled}
            onCheckedChange={setAutoSentenceBreakdownEnabled}
            disabled={isInReviewMode}
            data-testid='auto-sentence-breakdown-switch'
            aria-label='Auto sentence breakdown'
          />
        </div>
        <div className={toggleRowClass}>
          <Label data-testid='playback-captions-label' className={emojiClass}>
            💬
          </Label>
          <Switch
            checked={showPlaybackCaptionsState}
            onCheckedChange={setShowPlaybackCaptionsState}
            disabled={isInReviewMode}
            data-testid='playback-captions-switch'
            aria-label='Playback captions'
          />
        </div>
        <div className={toggleRowClass}>
          <Label data-testid='word-hints-label' className={emojiClass}>
            💡
          </Label>
          <Switch
            checked={showWordHintsState}
            onCheckedChange={setShowWordHintsState}
            data-testid='word-hints-switch'
            aria-label='Word hints'
          />
        </div>
        {isPreciseTiming ? (
          <div className={toggleRowClass}>
            <Label data-testid='karaoke-words-label' className={emojiClass}>
              🎤
            </Label>
            <Switch
              checked={karaokeWordsState}
              onCheckedChange={setKaraokeWordsState}
              data-testid='karaoke-words-switch'
              aria-label='Karaoke word highlighting'
            />
          </div>
        ) : null}
        <div className={toggleRowClass}>
          <Label
            data-testid='breakdown-open-by-default-label'
            className={emojiClass}
          >
            📖
          </Label>
          <Switch
            checked={breakdownOpenByDefaultState}
            onCheckedChange={setBreakdownOpenByDefaultState}
            data-testid='breakdown-open-by-default-switch'
            aria-label='Open sentence breakdowns by default'
          />
        </div>
        {languageSelectedState === chinese ? (
          <HiddenLevelToggles
            list='HSK'
            options={HSK_LEVEL_OPTIONS}
            hiddenLevels={hiddenHskLevels}
            onChange={setHskLevelHidden}
          />
        ) : null}
        {languageSelectedState === japanese ? (
          <HiddenLevelToggles
            list='JLPT'
            options={JLPT_LEVEL_OPTIONS}
            hiddenLevels={hiddenJlptLevels}
            onChange={setJlptLevelHidden}
          />
        ) : null}
        {languageSelectedState === french ? <HiddenCommonWordsChoice /> : null}
      </div>
    </div>
  );
};

export default LearningScreenActionBarVideoControls;
