// Checking a supplied plan against the timetable it claims to be for.
//
// The validator checks feasibility and reporting only. A legal plan passes
// even if a better plan exists.

import { hasDuty } from "./model.js";
import { MAX_CREWS, dutyProblems, sharedLegs } from "./rules.js";

export const COMPLETE = "COMPLETE";
export const PARTIAL = "PARTIAL";

/**
 * Return every problem found in `plan`; an empty list means accepted.
 *
 * `plan` is one entry of the output, e.g.
 * {"snapshot": "base", "selected": ["P1"], "uncovered": [], "status": "PARTIAL"}.
 */
export function validatePlan(plan, snapshot, timetable, proposals) {
  if (plan === null || typeof plan !== "object" || Array.isArray(plan)) {
    return ["plan must be a JSON object"];
  }

  const errors = [];
  const { selected, uncovered, status } = plan;

  // Snapshot label.
  if (plan.snapshot !== snapshot) {
    errors.push(`snapshot is ${show(plan.snapshot)}, expected ${show(snapshot)}`);
  }

  // Shape. Without lists of IDs nothing further can be checked.
  let shapeOk = true;
  if (!isListOfStrings(selected)) {
    errors.push("selected must be a list of duty IDs");
    shapeOk = false;
  }
  if (!isListOfStrings(uncovered)) {
    errors.push("uncovered must be a list of leg IDs");
    shapeOk = false;
  }
  if (!shapeOk) {
    return errors;
  }

  // Duty IDs.
  const unknownDuties = selected.filter((dutyId) => !hasDuty(proposals, dutyId));
  if (unknownDuties.length > 0) {
    errors.push(`unknown duty ID(s): ${unknownDuties.join(", ")}`);
  }
  const repeatedDuties = repeated(selected);
  if (repeatedDuties.length > 0) {
    errors.push(`duty ID(s) selected more than once: ${repeatedDuties.join(", ")}`);
  }
  const duties = unique(selected).filter((dutyId) => hasDuty(proposals, dutyId));

  // Crew limit.
  if (selected.length > MAX_CREWS) {
    errors.push(`${selected.length} duties selected but there are only ${MAX_CREWS} crews`);
  }

  // Overlaps.
  const overlap = sharedLegs(duties, proposals);
  if (overlap.length > 0) {
    errors.push(`leg(s) ${overlap.join(", ")} appear in more than one selected duty`);
  }

  // Duty legality under this timetable.
  for (const dutyId of duties) {
    for (const problem of dutyProblems(proposals[dutyId], timetable)) {
      errors.push(`duty ${dutyId} is not legal: ${problem}`);
    }
  }

  // Uncovered list: every omitted leg exactly once, nothing else.
  const covered = new Set(duties.flatMap((dutyId) => proposals[dutyId]));
  const actuallyUncovered = [...timetable.keys()].filter((legId) => !covered.has(legId));

  const unknownLegs = uncovered.filter((legId) => !timetable.has(legId));
  if (unknownLegs.length > 0) {
    errors.push(`uncovered lists unknown leg(s): ${unknownLegs.join(", ")}`);
  }
  const repeatedLegs = repeated(uncovered);
  if (repeatedLegs.length > 0) {
    errors.push(`uncovered lists leg(s) more than once: ${repeatedLegs.join(", ")}`);
  }
  const wronglyListed = unique(uncovered).filter((legId) => covered.has(legId));
  if (wronglyListed.length > 0) {
    errors.push(`uncovered lists leg(s) that a selected duty flies: ${wronglyListed.join(", ")}`);
  }
  const missing = actuallyUncovered.filter((legId) => !uncovered.includes(legId));
  if (missing.length > 0) {
    errors.push(`uncovered is missing leg(s) no selected duty flies: ${missing.join(", ")}`);
  }

  // Status.
  const expectedStatus = actuallyUncovered.length > 0 ? PARTIAL : COMPLETE;
  if (status !== COMPLETE && status !== PARTIAL) {
    errors.push(`status is ${show(status)}; it must be "${COMPLETE}" or "${PARTIAL}"`);
  } else if (status !== expectedStatus) {
    errors.push(`status is ${show(status)} but should be ${show(expectedStatus)}`);
  }

  return errors;
}

function isListOfStrings(value) {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

/** Items in first-seen order, without repeats. */
function unique(items) {
  return [...new Set(items)];
}

/** Items that appear more than once, each reported once. */
function repeated(items) {
  return unique(items.filter((item, index) => items.indexOf(item) !== index));
}

/** A value as it would appear in JSON, for error messages. */
function show(value) {
  return JSON.stringify(value) ?? String(value);
}
