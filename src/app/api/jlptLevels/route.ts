import { NextResponse } from 'next/server';
import { readJapaneseWords } from '@/app/jlpt/jlpt-level';
import { getTokenizer } from '@/app/jlpt/tokenizer';

// Works entirely from local files; needs no internet.
export async function POST(req: Request) {
  const { sentences } = (await req.json()) as {
    sentences?: { targetLang: string; words: string[] }[];
  };
  if (!Array.isArray(sentences)) {
    return NextResponse.json({ error: 'Missing sentences' }, { status: 400 });
  }

  try {
    const tokenizer = await getTokenizer();
    const read = sentences.map(({ targetLang, words }) =>
      readJapaneseWords(targetLang, words, (text) => tokenizer.tokenize(text)),
    );
    return NextResponse.json({
      levels: read.map((words) => words.map(({ level }) => level)),
      romaji: read.map((words) => words.map(({ romaji }) => romaji)),
    });
  } catch (error) {
    console.error('Error jlptLevels:', error);
    return NextResponse.json({ error: 'JLPT lookup failed' }, { status: 500 });
  }
}
