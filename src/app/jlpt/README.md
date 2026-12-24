# JLPT levels

- `JLPT_vocab_ALL.json` is an unmodified copy of `data/vocab/results/JLPT_vocab_ALL.json` from
  https://github.com/Bluskyo/JLPT_Vocabulary (MIT). The underlying lists are by Jonathan Waller,
  https://www.tanos.co.uk/jlpt/, licensed under Creative Commons BY.
- `jlpt-corrections.json` overrides it. It covers everyday words the list has at a much harder
  level under their kanji spelling (面白い N1, おもしろい N5), or only under another spelling (もの, 物).
- Dictionary forms come from the `kuromoji` npm package and the dictionary inside it. Nothing is
  downloaded at runtime.
