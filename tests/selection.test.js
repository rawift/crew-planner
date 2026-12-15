// Choosing the best combination: coverage, then crews, then waiting.

import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { buildTimetable } from "../src/model.js";
import { MAX_CREWS, isLegalDuty } from "../src/rules.js";
import { chooseBestPlan, combinations } from "../src/selection.js";
import { leg, loadExample, sorted } from "./helpers.js";

function legsCovered(selected, proposals) {
  return selected.reduce((total, dutyId) => total + proposals[dutyId].length, 0);
}

/** A greedy strategy, used only to show that it is not good enough. */
function longestDutyFirst(timetable, proposals) {
  const legal = Object.keys(proposals).filter((d) => isLegalDuty(proposals[d], timetable));
  const byLength = [...legal].sort((a, b) => proposals[b].length - proposals[a].length);
  const chosen = [];
  const used = new Set();
  for (const dutyId of byLength) {
    if (chosen.length === MAX_CREWS) break;
    if (proposals[dutyId].every((legId) => !used.has(legId))) {
      chosen.push(dutyId);
      proposals[dutyId].forEach((legId) => used.add(legId));
    }
  }
  return chosen;
}

describe("coverage", () => {
  test("example base timetable covers every leg", () => {
    const data = loadExample();
    const selected = chooseBestPlan(buildTimetable(data.legs), data.proposals);
    assert.deepEqual(sorted(selected), ["P1", "P4"]);
  });

  test("taking the longest duty first loses coverage", () => {
    const timetable = buildTimetable([
      leg("L1", "A", "B", 0, 20),
      leg("L2", "B", "C", 35, 55),
      leg("L3", "C", "D", 70, 90),
      leg("L4", "B", "E", 40, 60),
      leg("L5", "F", "C", 30, 50),
    ]);
    const proposals = {
      LONG: ["L1", "L2", "L3"], // 3 legs, but shares L1 and L3
      LEFT: ["L1", "L4"],
      RIGHT: ["L5", "L3"],
    };
    const greedy = longestDutyFirst(timetable, proposals);
    assert.deepEqual(greedy, ["LONG"]);
    assert.equal(legsCovered(greedy, proposals), 3);

    const selected = chooseBestPlan(timetable, proposals);
    assert.deepEqual(sorted(selected), ["LEFT", "RIGHT"]);
    assert.equal(legsCovered(selected, proposals), 4);
  });

  test("never selects duties that share a leg", () => {
    const data = loadExample();
    const selected = chooseBestPlan(buildTimetable(data.legs), data.proposals);
    const flown = selected.flatMap((dutyId) => data.proposals[dutyId]);
    assert.equal(new Set(flown).size, flown.length);
  });
});

describe("tie-breaks", () => {
  test("fewer crews beats less waiting when coverage ties", () => {
    const timetable = buildTimetable([
      leg("L1", "A", "B", 0, 20),
      leg("L2", "B", "C", 35, 55),
      leg("L3", "C", "D", 70, 90),
    ]);
    const proposals = {
      FIRST_TWO: ["L1", "L2"], // waits 15
      LAST: ["L3"], //           waits 0
      ALL_THREE: ["L1", "L2", "L3"], // waits 30, but needs only one crew
    };
    assert.deepEqual(chooseBestPlan(timetable, proposals), ["ALL_THREE"]);
  });

  test("less waiting wins when coverage and crews tie", () => {
    const timetable = buildTimetable([
      leg("L1", "A", "B", 0, 20),
      leg("L2", "B", "C", 35, 55),
      leg("L3", "B", "D", 50, 70),
    ]);
    const proposals = {
      SLOW: ["L1", "L3"], // waits 30
      FAST: ["L1", "L2"], // waits 15
    };
    assert.deepEqual(chooseBestPlan(timetable, proposals), ["FAST"]);
  });
});

describe("crew limit", () => {
  test("at most two duties even when more would fit", () => {
    const timetable = buildTimetable([
      leg("L1", "A", "B", 0, 20),
      leg("L2", "C", "D", 0, 20),
      leg("L3", "E", "F", 0, 20),
    ]);
    const proposals = { S1: ["L1"], S2: ["L2"], S3: ["L3"] };
    assert.equal(chooseBestPlan(timetable, proposals).length, 2);
  });

  test("two crews prefer the pair that covers most", () => {
    const timetable = buildTimetable([
      leg("L1", "A", "B", 0, 20),
      leg("L2", "B", "C", 35, 55),
      leg("L3", "X", "Y", 0, 20),
      leg("L4", "Q", "R", 0, 20),
    ]);
    const proposals = { SMALL_1: ["L3"], SMALL_2: ["L4"], BIG: ["L1", "L2"] };
    const selected = chooseBestPlan(timetable, proposals);
    // BIG plus either small duty covers 3 legs; the two small ones only 2.
    assert.ok(selected.includes("BIG"));
    assert.equal(legsCovered(selected, proposals), 3);
  });
});

describe("empty and illegal input", () => {
  test("no legal duty selects nothing", () => {
    const timetable = buildTimetable([leg("L1", "A", "B", 0, 100)]);
    assert.deepEqual(chooseBestPlan(timetable, { TOO_LONG: ["L1"] }), []);
  });

  test("empty timetable and proposals select nothing", () => {
    assert.deepEqual(chooseBestPlan(new Map(), {}), []);
  });
});

describe("combinations", () => {
  test("lists every pair once, in order", () => {
    assert.deepEqual([...combinations(["A", "B", "C"], 2)], [["A", "B"], ["A", "C"], ["B", "C"]]);
  });

  test("12 duties give 12 singles and 66 pairs", () => {
    const duties = Array.from({ length: 12 }, (_, i) => `D${i}`);
    assert.equal([...combinations(duties, 1)].length, 12);
    assert.equal([...combinations(duties, 2)].length, 66);
  });
});
