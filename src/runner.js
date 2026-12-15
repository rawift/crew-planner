// Planning the whole day: the base timetable, then each update in order.

import { applyUpdate, buildTimetable } from "./model.js";
import { chooseBestPlan } from "./selection.js";
import { COMPLETE, PARTIAL, validatePlan } from "./validator.js";

export const BASE = "base";

/** The planner produced a plan its own validator rejects. */
export class PlanValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "PlanValidationError";
  }
}

/**
 * The base timetable, then one timetable per update, as {name, timetable}.
 * Updates accumulate: each one is applied on top of all earlier ones.
 */
export function snapshots(data) {
  let timetable = buildTimetable(data.legs ?? []);
  const result = [{ name: BASE, timetable }];
  for (const update of data.updates ?? []) {
    timetable = applyUpdate(timetable, update);
    result.push({ name: update.name, timetable });
  }
  return result;
}

export function makePlanEntry(snapshot, selected, timetable, proposals) {
  const covered = new Set(selected.flatMap((dutyId) => proposals[dutyId]));
  const uncovered = [...timetable.keys()].filter((legId) => !covered.has(legId));
  return {
    snapshot,
    selected: [...selected],
    uncovered,
    status: uncovered.length > 0 ? PARTIAL : COMPLETE,
  };
}

/**
 * Best plan for the base timetable and after each update. Every plan is
 * checked by the validator before it is returned.
 */
export function planDay(data) {
  const proposals = data.proposals ?? {};
  const plans = [];
  for (const { name, timetable } of snapshots(data)) {
    const selected = chooseBestPlan(timetable, proposals);
    const entry = makePlanEntry(name, selected, timetable, proposals);
    const errors = validatePlan(entry, name, timetable, proposals);
    if (errors.length > 0) {
      throw new PlanValidationError(`plan for "${name}" failed validation: ${errors.join("; ")}`);
    }
    plans.push(entry);
  }
  return { plans };
}

/**
 * Validate a whole {"plans": [...]} result against the input: one plan per
 * snapshot, in order. Returns every problem; an empty list means accepted.
 */
export function checkOutput(output, data) {
  if (output === null || typeof output !== "object" || !Array.isArray(output.plans)) {
    return ['output must be an object with a "plans" list'];
  }
  const expected = snapshots(data);
  const errors = [];
  if (output.plans.length !== expected.length) {
    errors.push(`expected ${expected.length} plans (base plus one per update), got ${output.plans.length}`);
  }
  const proposals = data.proposals ?? {};
  const count = Math.min(expected.length, output.plans.length);
  for (let i = 0; i < count; i++) {
    const { name, timetable } = expected[i];
    for (const problem of validatePlan(output.plans[i], name, timetable, proposals)) {
      errors.push(`${name}: ${problem}`);
    }
  }
  return errors;
}

/** JSON with one plan per line, like the example in the assignment. */
export function formatOutput(output) {
  const lines = output.plans.map((plan) => JSON.stringify(plan)).join(",\n  ");
  return `{"plans": [\n  ${lines}\n]}`;
}
