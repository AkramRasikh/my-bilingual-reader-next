import { snippetReviewL3Bridge } from './snippet-review-l3-bridge';

describe('snippetReviewL3Bridge', () => {
  beforeEach(() => snippetReviewL3Bridge.reset());

  it('is free until a card claims L3', () => {
    expect(snippetReviewL3Bridge.isClaimed()).toBe(false);
    const release = snippetReviewL3Bridge.claim();
    expect(snippetReviewL3Bridge.isClaimed()).toBe(true);
    release();
    expect(snippetReviewL3Bridge.isClaimed()).toBe(false);
  });

  it('stays claimed while any card still holds it', () => {
    const releaseA = snippetReviewL3Bridge.claim();
    const releaseB = snippetReviewL3Bridge.claim();
    releaseA();
    releaseA();
    expect(snippetReviewL3Bridge.isClaimed()).toBe(true);
    releaseB();
    expect(snippetReviewL3Bridge.isClaimed()).toBe(false);
  });
});
