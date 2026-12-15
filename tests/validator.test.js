// The validator: accepts legal, correctly reported plans and rejects the rest.

import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { buildTimetable } from "../src/model.js";
import { planDay, snapshots } from "../src/runner.js";
import { validatePlan } from "../src/validator.js";
import { leg, loadExample } from "./helpers.js";

function plan(snapshot, selected, uncovered, status) {
  return { snapshot, selected, uncovered, status };
}

describe("validator on the example", () => {
  const data = loadExample();
  const { proposals } = data;
  const [base, delayed] = snapshots(data);
  const checkBase = (candidate) => validatePlan(candidate, "base", base.timetable, proposals);
  const checkDelayed = (candidate) => validatePlan(candidate, "delay-L3", delayed.timetable, proposals);

  // Accepted plans

  test("accepts every plan the planner produces", () => {
    const { plans } = planDay(data);
    snapshots(data).forEach(({ name, timetable }, i) => {
      assert.deepEqual(validatePlan(plans[i], name, timetable, proposals), []);
    });
  });

  test("accepts a legal plan even when a better one exists", () => {
    assert.deepEqual(checkBase(plan("base", ["P2", "P4"], ["L3"], "PARTIAL")), []);
  });

  test("accepts the empty plan", () => {
    assert.deepEqual(checkBase(plan("base", [], ["L1", "L2", "L3", "L4", "L5"], "PARTIAL")), []);
  });

  test("order within lists does not matter", () => {
    assert.deepEqual(checkDelayed(plan("delay-L3", ["P4", "P3"], ["L1"], "PARTIAL")), []);
  });

  // A plan that becomes invalid after an update

  test("base plan is rejected once L3 is delayed", () => {
    const bestAtBase = plan("base", ["P1", "P4"], [], "COMPLETE");
    assert.deepEqual(checkBase(bestAtBase), []);

    const errors = checkDelayed({ ...bestAtBase, snapshot: "delay-L3" });
    assert.equal(errors.length, 1);
    assert.match(errors[0], /duty P1 is not legal/);
    assert.match(errors[0], /spans 95 min/);
  });

  // Snapshot label and duty IDs

  test("rejects wrong snapshot label", () => {
    assert.deepEqual(checkDelayed(plan("base", ["P2", "P4"], ["L3"], "PARTIAL")),
      ['snapshot is "base", expected "delay-L3"']);
  });

  test("rejects unknown duty ID", () => {
    assert.deepEqual(checkBase(plan("base", ["P9"], ["L1", "L2", "L3", "L4", "L5"], "PARTIAL")),
      ["unknown duty ID(s): P9"]);
  });

  test("rejects a duty ID that only exists on Object.prototype", () => {
    assert.deepEqual(checkBase(plan("base", ["toString"], ["L1", "L2", "L3", "L4", "L5"], "PARTIAL")),
      ["unknown duty ID(s): toString"]);
  });

  test("rejects the same duty twice", () => {
    assert.deepEqual(checkBase(plan("base", ["P4", "P4"], ["L1", "L2", "L3"], "PARTIAL")),
      ["duty ID(s) selected more than once: P4"]);
  });

  // Overlaps

  test("rejects duties that share legs", () => {
    assert.deepEqual(checkBase(plan("base", ["P1", "P2"], ["L4", "L5"], "PARTIAL")),
      ["leg(s) L1, L2 appear in more than one selected duty"]);
  });

  // Uncovered list

  test("rejects uncovered that misses a leg", () => {
    assert.deepEqual(checkBase(plan("base", ["P2", "P4"], [], "PARTIAL")),
      ["uncovered is missing leg(s) no selected duty flies: L3"]);
  });

  test("rejects uncovered that lists a covered leg", () => {
    assert.deepEqual(checkBase(plan("base", ["P2", "P4"], ["L3", "L1"], "PARTIAL")),
      ["uncovered lists leg(s) that a selected duty flies: L1"]);
  });

  test("rejects uncovered that lists a leg twice", () => {
    assert.deepEqual(checkBase(plan("base", ["P2", "P4"], ["L3", "L3"], "PARTIAL")),
      ["uncovered lists leg(s) more than once: L3"]);
  });

  test("rejects uncovered that lists an unknown leg", () => {
    assert.deepEqual(checkBase(plan("base", ["P2", "P4"], ["L3", "L9"], "PARTIAL")),
      ["uncovered lists unknown leg(s): L9"]);
  });

  // Status

  test("rejects COMPLETE when a leg is uncovered", () => {
    assert.deepEqual(checkBase(plan("base", ["P2", "P4"], ["L3"], "COMPLETE")),
      ['status is "COMPLETE" but should be "PARTIAL"']);
  });

  test("rejects PARTIAL when every leg is covered", () => {
    assert.deepEqual(checkBase(plan("base", ["P1", "P4"], [], "PARTIAL")),
      ['status is "PARTIAL" but should be "COMPLETE"']);
  });

  test("rejects unknown status", () => {
    assert.deepEqual(checkBase(plan("base", ["P1", "P4"], [], "DONE")),
      ['status is "DONE"; it must be "COMPLETE" or "PARTIAL"']);
  });

  // Shape

  test("rejects a plan with missing fields", () => {
    const errors = checkBase({ snapshot: "base" });
    assert.ok(errors.includes("selected must be a list of duty IDs"));
    assert.ok(errors.includes("uncovered must be a list of leg IDs"));
  });

  test("rejects something that is not a plan", () => {
    assert.deepEqual(checkBase(["P1", "P4"]), ["plan must be a JSON object"]);
  });
});

describe("validator crew limit", () => {
  test("rejects more duties than crews", () => {
    const timetable = buildTimetable([
      leg("L1", "A", "B", 0, 20),
      leg("L2", "C", "D", 0, 20),
      leg("L3", "E", "F", 0, 20),
    ]);
    const proposals = { S1: ["L1"], S2: ["L2"], S3: ["L3"] };
    assert.deepEqual(validatePlan(plan("base", ["S1", "S2", "S3"], [], "COMPLETE"), "base", timetable, proposals),
      ["3 duties selected but there are only 2 crews"]);
  });
});

describe("validator on an empty timetable", () => {
  test("an empty timetable must be reported COMPLETE", () => {
    assert.deepEqual(validatePlan(plan("base", [], [], "COMPLETE"), "base", new Map(), {}), []);
    assert.deepEqual(validatePlan(plan("base", [], [], "PARTIAL"), "base", new Map(), {}),
      ['status is "PARTIAL" but should be "COMPLETE"']);
  });
});
