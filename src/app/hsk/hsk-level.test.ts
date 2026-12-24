import type { ContentTypes } from '../types/content-types';
import { addHskLevels, getHskLevel, withoutHskLevels } from './hsk-level';

describe('getHskLevel', () => {
  it.each([
    ['笑话', 4],
    ['任何人', 4],
    ['道理', 5],
    ['可是', 3],
    ['非常非常地', 2],
  ])('%s is level %d', (word, level) => {
    expect(getHskLevel(word)).toBe(level);
  });

  it.each(['', 'constructor', 'OK', '哈利', '我爸'])(
    'returns null for %p',
    (word) => expect(getHskLevel(word)).toBeNull(),
  );
});

describe('addHskLevels', () => {
  const item: Pick<ContentTypes, 'id' | 'content'> = {
    id: 'c1',
    content: [
      { id: 's1', baseLang: '', targetLang: '', time: 0 },
      {
        id: 's2',
        baseLang: '',
        targetLang: '',
        time: 1,
        vocab: [
          { surfaceForm: '笑话', meaning: 'joke', time: 1, endTime: 2 },
          { surfaceForm: 'OK', meaning: 'OK' },
        ],
      },
    ],
  };

  it('only adds hskLevel', () => {
    const [result] = addHskLevels([item]);
    expect(result).toEqual({
      ...item,
      content: [
        item.content[0],
        {
          ...item.content[1],
          vocab: [
            { ...item.content[1].vocab![0], hskLevel: 4 },
            { ...item.content[1].vocab![1], hskLevel: null },
          ],
        },
      ],
    });
  });

  it('returns the same array when every level is already set', () => {
    const filled = addHskLevels([item]);
    expect(addHskLevels(filled)).toBe(filled);
  });

  it('leaves nothing behind when levels are removed before saving', () => {
    const [filled] = addHskLevels([item]);
    expect(withoutHskLevels(filled.content[1])).toEqual(item.content[1]);
  });
});
