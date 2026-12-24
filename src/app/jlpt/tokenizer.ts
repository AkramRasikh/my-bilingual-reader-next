import path from 'path';
import kuromoji, { type IpadicFeatures, type Tokenizer } from 'kuromoji';

let tokenizer: Promise<Tokenizer<IpadicFeatures>> | undefined;

/** Server only: loads the dictionary from disk on first use, then reuses it. */
export function getTokenizer() {
  tokenizer ??= new Promise<Tokenizer<IpadicFeatures>>((resolve, reject) => {
    kuromoji
      .builder({
        dicPath: path.join(process.cwd(), 'node_modules/kuromoji/dict'),
      })
      .build((error, built) => (error ? reject(error) : resolve(built)));
  }).catch((error) => {
    tokenizer = undefined;
    throw error;
  });
  return tokenizer;
}
