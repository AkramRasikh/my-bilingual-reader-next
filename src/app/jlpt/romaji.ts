/** Katakana as romaji (Hepburn, long vowels marked by ー become ā, ō…). */
const SYLLABLES: Record<string, string> = Object.fromEntries(
  `ア a イ i ウ u エ e オ o カ ka キ ki ク ku ケ ke コ ko ガ ga ギ gi グ gu ゲ ge ゴ go
  サ sa シ shi ス su セ se ソ so ザ za ジ ji ズ zu ゼ ze ゾ zo タ ta チ chi ツ tsu テ te ト to
  ダ da ヂ ji ヅ zu デ de ド do ナ na ニ ni ヌ nu ネ ne ノ no ハ ha ヒ hi フ fu ヘ he ホ ho
  バ ba ビ bi ブ bu ベ be ボ bo パ pa ピ pi プ pu ペ pe ポ po マ ma ミ mi ム mu メ me モ mo
  ヤ ya ユ yu ヨ yo ラ ra リ ri ル ru レ re ロ ro ワ wa ヲ o ン n ヴ vu
  ァ a ィ i ゥ u ェ e ォ o ャ ya ュ yu ョ yo ヮ wa
  キャ kya キュ kyu キョ kyo ギャ gya ギュ gyu ギョ gyo シャ sha シュ shu ショ sho シェ she
  ジャ ja ジュ ju ジョ jo ジェ je チャ cha チュ chu チョ cho チェ che ニャ nya ニュ nyu ニョ nyo
  ヒャ hya ヒュ hyu ヒョ hyo ビャ bya ビュ byu ビョ byo ピャ pya ピュ pyu ピョ pyo
  ミャ mya ミュ myu ミョ myo リャ rya リュ ryu リョ ryo ティ ti ディ di デュ dyu トゥ tu ドゥ du
  ファ fa フィ fi フェ fe フォ fo ウィ wi ウェ we ウォ wo ヴァ va ヴィ vi ヴェ ve ヴォ vo ツァ tsa`
    .trim()
    .split(/\s+/)
    .reduce<[string, string][]>((pairs, text, index, all) => {
      if (index % 2) pairs.push([all[index - 1], text]);
      return pairs;
    }, []),
);
const LONG: Record<string, string> = { a: 'ā', i: 'ī', u: 'ū', e: 'ē', o: 'ō' };

export const toKatakana = (text: string) =>
  text.replace(/[ぁ-ゖ]/g, (char) =>
    String.fromCharCode(char.charCodeAt(0) + 0x60),
  );

/** Romaji of kana, or '' when the text has anything else in it. */
export function toRomaji(kana: string): string {
  const text = toKatakana(kana);
  let romaji = '';
  let doubled = false;
  for (let index = 0; index < text.length; ) {
    const char = text[index];
    if (char === 'ッ') {
      doubled = true;
      index += 1;
      continue;
    }
    if (char === 'ー') {
      romaji = romaji.replace(/[aiueo]$/, (vowel) => LONG[vowel]);
      index += 1;
      continue;
    }
    const pair = SYLLABLES[text.slice(index, index + 2)];
    const syllable =
      pair && index + 1 < text.length ? pair : SYLLABLES[char];
    if (!syllable) return '';
    if (doubled) romaji += syllable.startsWith('ch') ? 't' : syllable[0];
    doubled = false;
    if (text[index - 1] === 'ン' && /^[aiueoy]/.test(syllable)) romaji += "'";
    romaji += syllable;
    index += syllable === pair ? 2 : 1;
  }
  return romaji;
}
