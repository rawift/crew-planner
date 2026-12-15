// Input data: legs, the timetable built from them, and time updates.

import { readFileSync } from "node:fs";

/** One flight. Times are minutes from midnight. Frozen so it cannot change by accident. */
export function makeLeg({ id, origin, destination, depart, arrive }) {
  return Object.freeze({ id, origin, destination, depart, arrive });
}

/**
 * Leg ID -> leg. A Map keeps legs in input order; a plain object would
 * reorder IDs that look like numbers ("10" before "2").
 */
export function buildTimetable(rawLegs = []) {
  const timetable = new Map();
  for (const raw of rawLegs) {
    if (timetable.has(raw.id)) {
      throw new Error(`leg ID "${raw.id}" appears more than once`);
    }
    timetable.set(raw.id, makeLeg(raw));
  }
  return timetable;
}

/**
 * Return a new timetable with one leg retimed. The given one is not changed,
 * so each snapshot keeps its own timetable while changes still accumulate.
 */
export function applyUpdate(timetable, update) {
  const leg = timetable.get(update.leg);
  if (leg === undefined) {
    throw new Error(`update "${update.name}" refers to unknown leg "${update.leg}"`);
  }
  const retimed = new Map(timetable);
  retimed.set(leg.id, makeLeg({ ...leg, depart: update.depart, arrive: update.arrive }));
  return retimed;
}

export function loadInput(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

/** True if `dutyId` is one of the proposals' own IDs (so "toString" is not mistaken for one). */
export function hasDuty(proposals, dutyId) {
  return Object.hasOwn(proposals, dutyId);
}
