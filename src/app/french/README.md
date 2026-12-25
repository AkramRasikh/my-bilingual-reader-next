# French word ranks

`french-ranks.json` maps a French word form to the rank of its dictionary form by film subtitle
frequency (1 = most common). It is adapted from
[Lexique 3.83](http://www.lexique.org/) by Boris New and Christophe Pallier, licensed under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), and is shared under the same licence.

Changes made to the original:

- Each dictionary form's `freqlemfilms2` is added up over its parts of speech, then ranked. A word
  form with several dictionary forms gets the most common one.
- Only forms ranked 3,000 or better are kept, plus rarer forms with a space, hyphen or apostrophe.
  Those have rank `0`: listed, so not split into parts, but always shown.

To rebuild it, download http://www.lexique.org/databases/Lexique383/Lexique383.tsv (26 MB, don't
commit it) and run `node scripts/build-french-ranks.mjs path/to/Lexique383.tsv`. Nothing is
downloaded at runtime.
