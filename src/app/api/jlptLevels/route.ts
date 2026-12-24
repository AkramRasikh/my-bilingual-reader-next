import { NextResponse } from 'next/server';
import { getJlptLevels } from '@/app/jlpt/jlpt-level';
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
    return NextResponse.json({
      levels: sentences.map(({ targetLang, words }) =>
        getJlptLevels(targetLang, words, (text) => tokenizer.tokenize(text)),
      ),
    });
  } catch (error) {
    console.error('Error jlptLevels:', error);
    return NextResponse.json({ error: 'JLPT lookup failed' }, { status: 500 });
  }
}
