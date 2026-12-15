// Duty rules: same station, 15-minute connections, 90-minute span.

import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { buildTimetable } from "../src/model.js";
import { dutyProblems, dutyWait, isLegalDuty } from "../src/rules.js";
import { leg, loadExample } from "./helpers.js";

describe("connection time", () => {
  test("exactly 15 minutes between legs is legal", () => {
    const timetable = buildTimetable([leg("A1", "A", "B", 0, 20), leg("A2", "B", "C", 35, 55)]);
    assert.deepEqual(dutyProblems(["A1", "A2"], timetable), []);
  });

  test("14 minutes between legs is illegal", () => {
    const timetable = buildTimetable([leg("A1", "A", "B", 0, 20), leg("A2", "B", "C", 34, 55)]);
    const problems = dutyProblems(["A1", "A2"], timetable);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /only 14 min/);
  });

  test("next leg departing before the previous arrives is illegal", () => {
    const timetable = buildTimetable([leg("A1", "A", "B", 30, 50), leg("A2", "B", "C", 0, 20)]);
    assert.equal(isLegalDuty(["A1", "A2"], timetable), false);
  });

  test("legs must meet at the same station", () => {
    const timetable = buildTimetable([leg("A1", "A", "B", 0, 20), leg("A2", "C", "D", 40, 60)]);
    const problems = dutyProblems(["A1", "A2"], timetable);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /arrives at B but A2 departs from C/);
  });
});

describe("duty span", () => {
  test("example P1 spans exactly 90 minutes and is legal", () => {
    const timetable = buildTimetable(loadExample().legs);
    assert.deepEqual(dutyProblems(["L1", "L2", "L3"], timetable), []);
  });

  test("91-minute span is illegal even with good connections", () => {
    const timetable = buildTimetable([
      leg("A1", "A", "B", 0, 20),
      leg("A2", "B", "C", 35, 55),
      leg("A3", "C", "D", 70, 91),
    ]);
    const problems = dutyProblems(["A1", "A2", "A3"], timetable);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /spans 91 min/);
  });

  test("single leg of exactly 90 minutes is legal", () => {
    const timetable = buildTimetable([leg("A1", "A", "B", 100, 190)]);
    assert.equal(isLegalDuty(["A1"], timetable), true);
  });

  test("single leg over 90 minutes is illegal", () => {
    const timetable = buildTimetable([leg("A1", "A", "B", 100, 191)]);
    assert.equal(isLegalDuty(["A1"], timetable), false);
  });
});

describe("duty shape", () => {
  test("more than three legs is illegal", () => {
    const timetable = buildTimetable([
      leg("A1", "A", "B", 0, 5),
      leg("A2", "B", "C", 20, 25),
      leg("A3", "C", "D", 40, 45),
      leg("A4", "D", "E", 60, 65),
    ]);
    assert.equal(isLegalDuty(["A1", "A2", "A3", "A4"], timetable), false);
  });

  test("empty duty is illegal", () => {
    assert.equal(isLegalDuty([], new Map()), false);
  });
});

describe("wait time", () => {
  test("wait is the sum of gaps between consecutive legs", () => {
    const timetable = buildTimetable(loadExample().legs);
    assert.equal(dutyWait(["L1", "L2", "L3"], timetable), 30);
  });

  test("single-leg duty waits zero", () => {
    const timetable = buildTimetable(loadExample().legs);
    assert.equal(dutyWait(["L4"], timetable), 0);
  });
});
