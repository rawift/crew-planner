// Choosing which duties the crews fly.

import { MAX_CREWS, dutyWait, isLegalDuty, sharedLegs } from "./rules.js";

/**
 * Ranking key for a plan with no shared legs: [-legsCovered, crewsUsed, totalWait].
 * Compare two keys with compareScores; smaller is better. So, in priority
 * order: most legs covered, then fewest crews, then least waiting.
 */
export function planScore(dutyIds, timetable, proposals) {
  let legsCovered = 0;
  let totalWait = 0;
  for (const dutyId of dutyIds) {
    legsCovered += proposals[dutyId].length;
    totalWait += dutyWait(proposals[dutyId], timetable);
  }
  return [-legsCovered, dutyIds.length, totalWait];
}

/** Negative if score `a` is better than `b`, positive if worse, 0 if tied on every rule. */
export function compareScores(a, b) {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      return a[i] - b[i];
    }
  }
  return 0;
}

/** Every way to pick `size` items from `items`, keeping their order. */
export function* combinations(items, size, start = 0) {
  if (size === 0) {
    yield [];
    return;
  }
  for (let i = start; i <= items.length - size; i++) {
    for (const rest of combinations(items, size - 1, i + 1)) {
      yield [items[i], ...rest];
    }
  }
}

/**
 * Return the duty IDs of the best plan for this timetable.
 *
 * Scores every combination of up to `maxCrews` legal duties that share no
 * leg, including the empty plan. When several plans tie on every rule, the
 * first one found (in proposal order) is kept, so output is repeatable.
 */
export function chooseBestPlan(timetable, proposals, maxCrews = MAX_CREWS) {
  const legal = Object.keys(proposals).filter((dutyId) => isLegalDuty(proposals[dutyId], timetable));

  let best = [];
  let bestScore = planScore(best, timetable, proposals);
  for (let size = 1; size <= maxCrews; size++) {
    for (const combo of combinations(legal, size)) {
      if (sharedLegs(combo, proposals).length > 0) {
        continue;
      }
      const score = planScore(combo, timetable, proposals);
      if (compareScores(score, bestScore) < 0) {
        best = combo;
        bestScore = score;
      }
    }
  }
  return best;
}
