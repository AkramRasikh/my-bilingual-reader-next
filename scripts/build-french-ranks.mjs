// Generates src/app/french/french-ranks.json (word form -> rank of its dictionary form)
// from http://www.lexique.org/databases/Lexique383/Lexique383.tsv
// Usage: node scripts/build-french-ranks.mjs path/to/Lexique383.tsv [path/to/transcripts.json]
// With transcripts, it also reports the hidden share and the words that weren't found.
// Needs Node 22.18+ or 23.6+, which can import the TypeScript lookup.
import fs from 'node:fs';
import {
  RARE,
  frenchParts,
  getFrenchRank,
} from '../src/app/french/french-rank.ts';

const LARGEST_CHOICE = 3000;
const [source, transcripts] = process.argv.slice(2);
if (!source) throw new Error('Pass the path to Lexique383.tsv');

const [header, ...lines] = fs.readFileSync(source, 'utf8').trimEnd().split(/\r?\n/);
const columns = header.split('\t');
const [ortho, lemme, cgram, freq] = ['ortho', 'lemme', 'cgram', 'freqlemfilms2'].map(
  (name) => {
    const index = columns.indexOf(name);
    if (index === -1) throw new Error(`No ${name} column`);
    return index;
  },
);
const rows = lines.map((line) => line.split('\t'));

// The frequency is repeated on every form, so count it once per lemma and part of speech.
const byEntry = new Map();
for (const row of rows) {
  byEntry.set(`${row[lemme]}\t${row[cgram]}`, Number(row[freq]));
}
const frequencies = new Map();
for (const [entry, frequency] of byEntry) {
  const lemma = entry.split('\t')[0];
  frequencies.set(lemma, (frequencies.get(lemma) ?? 0) + frequency);
}
const rankByLemma = new Map(
  [...frequencies]
    .sort(([a, x], [b, y]) => y - x || (a < b ? -1 : 1))
    .map(([lemma], index) => [lemma, index + 1]),
);

const allRanks = new Map();
for (const row of rows) {
  const rank = rankByLemma.get(row[lemme]);
  allRanks.set(row[ortho], Math.min(allRanks.get(row[ortho]) ?? rank, rank));
}

const shipped = {};
for (const [form, rank] of allRanks) {
  if (rank <= LARGEST_CHOICE) shipped[form] = rank;
  else if (/[ '-]/.test(form)) shipped[form] = RARE;
}
const output = new URL('../src/app/french/french-ranks.json', import.meta.url);
fs.writeFileSync(output, `${JSON.stringify(shipped).replaceAll(',"', ',\n"')}\n`);
console.log(`Wrote ${Object.keys(shipped).length} of ${allRanks.size} forms`);

if (transcripts) {
  // The database's answer: [{ content: [...] }, { words: [...] }, { sentences: [...] }]
  const { content } = JSON.parse(fs.readFileSync(transcripts, 'utf8')).find(
    (part) => part.content,
  );
  const forms = content
    .flatMap((item) => item.content ?? [])
    .flatMap((sentence) => sentence.vocab ?? [])
    .map((word) => word.surfaceForm ?? '');
  const shippedRanks = new Map(Object.entries(shipped));
  const ranks = forms.map((form) => getFrenchRank(form, shippedRanks));
  for (const limit of [500, 1000, 2000, 3000]) {
    const hidden = ranks.filter((rank) => rank !== null && rank <= limit).length;
    console.log(`${limit}: ${hidden} of ${forms.length} hidden`);
  }
  const missing = new Map();
  let items = 0;
  for (const form of forms) {
    // The full list, so that rare words aren't reported as missing.
    const unknown = frenchParts(form, allRanks).filter((part) => !allRanks.has(part));
    if (unknown.length > 0) items += 1;
    unknown.forEach((part) => missing.set(part, (missing.get(part) ?? 0) + 1));
  }
  console.log(`Not found: ${missing.size} words in ${items} items`);
  console.log([...missing.keys()].sort((a, b) => a.localeCompare(b, 'fr')).join(', '));
}
