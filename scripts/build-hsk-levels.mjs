// Generates src/app/hsk/hsk-levels.json (word -> HSK level) from complete.json in
// https://github.com/drkameleon/complete-hsk-vocabulary
// Usage: node scripts/build-hsk-levels.mjs path/to/complete.json
import fs from 'node:fs';

const PREFIX = 'newest-';
const source = process.argv[2];
if (!source) throw new Error('Pass the path to complete.json');

const levels = {};
for (const { simplified, level } of JSON.parse(fs.readFileSync(source, 'utf8'))) {
  for (const tag of level) {
    if (!tag.startsWith(PREFIX)) continue;
    // 7 stands for the combined 7–9 band.
    const value = Math.min(Number(tag.slice(PREFIX.length)), 7);
    levels[simplified] = Math.min(levels[simplified] ?? value, value);
  }
}

const output = new URL('../src/app/hsk/hsk-levels.json', import.meta.url);
fs.writeFileSync(output, `${JSON.stringify(levels, null, 0).replaceAll(',"', ',\n"')}\n`);
console.log(`Wrote ${Object.keys(levels).length} words`);
