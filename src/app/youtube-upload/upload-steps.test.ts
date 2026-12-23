import { uploadSteps, type PreciseProgress } from './upload-steps';

const base = {
  downloaded: true,
  lines: 40,
  loading: false,
  formatSelectionRequired: false,
  precise: null as PreciseProgress | null,
  preciseFlow: true,
  preciseAvailable: true,
  missingEnglish: 0,
  uploaded: false,
};
const states = (input: Partial<typeof base>) =>
  uploadSteps({ ...base, ...input }).map((s) => [s.id, s.state]);

test('before download, only the first step is current', () => {
  const steps = uploadSteps({ ...base, downloaded: false, lines: 0 });
  expect(steps.map((s) => s.state)).toEqual([
    'current',
    'todo',
    'todo',
    'todo',
    'todo',
  ]);
  expect(steps[0].detail).toMatch(/Download Audio/);
});

test('precise flow walks process, review, then save', () => {
  const progress = { rows: 40, toReview: 40, unanalysed: 40, busy: false };
  expect(states({ precise: progress })).toEqual([
    ['download', 'done'],
    ['video', 'done'],
    ['process', 'current'],
    ['review', 'todo'],
    ['save', 'todo'],
  ]);
  const reviewing = uploadSteps({
    ...base,
    precise: { ...progress, unanalysed: 0, toReview: 3 },
  });
  expect(reviewing[3]).toMatchObject({ state: 'current' });
  expect(reviewing[3].detail).toMatch(/^3 lines need review/);
  expect(
    states({ precise: { ...progress, unanalysed: 0, toReview: 0 } }).at(-1),
  ).toEqual(['save', 'current']);
});

test('a pending format choice blocks later steps', () => {
  expect(states({ formatSelectionRequired: true })[1]).toEqual([
    'video',
    'current',
  ]);
});

test('legacy flow: missing English is optional and save stays reachable', () => {
  expect(states({ preciseFlow: false, missingEnglish: 5 })).toEqual([
    ['download', 'done'],
    ['video', 'done'],
    ['translate', 'optional'],
    ['save', 'current'],
  ]);
  expect(
    states({ preciseFlow: false, uploaded: true }).every(
      ([, state]) => state === 'done',
    ),
  ).toBe(true);
});
