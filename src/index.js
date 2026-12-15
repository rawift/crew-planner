// Two-crew duty planner: everything callable from other code.

export { applyUpdate, buildTimetable, loadInput, makeLeg } from "./model.js";
export { dutyProblems, dutyWait, isLegalDuty, sharedLegs } from "./rules.js";
export { chooseBestPlan, planScore } from "./selection.js";
export { validatePlan } from "./validator.js";
export { PlanValidationError, checkOutput, planDay, snapshots } from "./runner.js";
