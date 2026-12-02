/**
 * L3 saves a word in the active snippet review card. Outside that, L3 toggles
 * the English line. Cards claim L3 while active so the toggle can step aside.
 * A count, not a flag, so one card releasing never frees another's claim.
 */
let activeClaims = 0;

export const snippetReviewL3Bridge = {
  /** Returns the release function: call it once when the card stops owning L3. */
  claim() {
    activeClaims += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      activeClaims -= 1;
    };
  },
  isClaimed() {
    return activeClaims > 0;
  },
  /** Test helper. */
  reset() {
    activeClaims = 0;
  },
};
