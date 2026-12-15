// The operating rules from the assignment, in one place.

export const MAX_CREWS = 2; //               each crew takes at most one duty
export const MIN_LEGS_PER_DUTY = 1;
export const MAX_LEGS_PER_DUTY = 3;
export const MIN_CONNECTION_MINUTES = 15; // arrival -> next departure, inclusive
export const MAX_DUTY_MINUTES = 90; //       first departure -> final arrival, inclusive

/** Consecutive pairs: [a, b, c] -> [[a, b], [b, c]]. */
function consecutivePairs(items) {
  return items.slice(1).map((next, i) => [items[i], next]);
}

/**
 * Every reason this duty cannot be flown under this timetable.
 * An empty list means the duty is legal.
 */
export function dutyProblems(legIds, timetable) {
  if (legIds.length < MIN_LEGS_PER_DUTY || legIds.length > MAX_LEGS_PER_DUTY) {
    return [`has ${legIds.length} legs; a duty needs ${MIN_LEGS_PER_DUTY} to ${MAX_LEGS_PER_DUTY}`];
  }
  const unknown = legIds.filter((legId) => !timetable.has(legId));
  if (unknown.length > 0) {
    return [`refers to unknown leg(s) ${unknown.join(", ")}`];
  }
  if (new Set(legIds).size !== legIds.length) {
    return ["lists the same leg more than once"];
  }

  const legs = legIds.map((legId) => timetable.get(legId));
  const problems = [];
  for (const [prev, next] of consecutivePairs(legs)) {
    if (prev.destination !== next.origin) {
      problems.push(`${prev.id} arrives at ${prev.destination} but ${next.id} departs from ${next.origin}`);
    }
    const gap = next.depart - prev.arrive;
    if (gap < MIN_CONNECTION_MINUTES) {
      problems.push(`only ${gap} min between ${prev.id} arriving and ${next.id} departing ` +
        `(minimum ${MIN_CONNECTION_MINUTES})`);
    }
  }

  const span = legs[legs.length - 1].arrive - legs[0].depart;
  if (span > MAX_DUTY_MINUTES) {
    problems.push(`spans ${span} min from first departure to final arrival (maximum ${MAX_DUTY_MINUTES})`);
  }
  return problems;
}

export function isLegalDuty(legIds, timetable) {
  return dutyProblems(legIds, timetable).length === 0;
}

/** Total minutes the crew waits between consecutive legs. A single-leg duty waits 0. */
export function dutyWait(legIds, timetable) {
  const legs = legIds.map((legId) => timetable.get(legId));
  return consecutivePairs(legs).reduce((total, [prev, next]) => total + (next.depart - prev.arrive), 0);
}

/** Legs that appear in more than one of the given duties. */
export function sharedLegs(dutyIds, proposals) {
  const seen = new Set();
  const shared = [];
  for (const dutyId of dutyIds) {
    for (const legId of proposals[dutyId]) {
      if (seen.has(legId) && !shared.includes(legId)) {
        shared.push(legId);
      }
      seen.add(legId);
    }
  }
  return shared;
}
