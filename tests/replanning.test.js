// Replanning the day: base timetable, then each update in order.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";

import { isLegalDuty } from "../src/rules.js";
import { planDay, snapshots } from "../src/runner.js";
import { EXAMPLE_PATH, PROJECT_ROOT, leg, loadExample, sorted } from "./helpers.js";

function exampleWithUpdates(...updates) {
  return { ...loadExample(), updates };
}

const DELAY_L3 = { name: "delay-L3", leg: "L3", depart: 70, arrive: 95 };
const NUDGE_L4 = { name: "nudge-L4", leg: "L4", depart: 10, arrive: 30 };
const RECOVER_L3 = { name: "recover-L3", leg: "L3", depart: 70, arrive: 90 };

describe("worked example", () => {
  test("matches the worked example from the assignment", () => {
    const { plans } = planDay(loadExample());
    assert.deepEqual(plans.map((p) => p.snapshot), ["base", "delay-L3"]);

    const [base, delayed] = plans;
    assert.deepEqual(sorted(base.selected), ["P1", "P4"]);
    assert.deepEqual(base.uncovered, []);
    assert.equal(base.status, "COMPLETE");

    // P2+P4 and P3+P4 tie on every rule; either is correct.
    const chosen = sorted(delayed.selected).join("+");
    assert.ok(["P2+P4", "P3+P4"].includes(chosen), chosen);
    assert.deepEqual(delayed.uncovered, chosen === "P2+P4" ? ["L3"] : ["L1"]);
    assert.equal(delayed.status, "PARTIAL");
  });

  test("a previously legal duty becomes unusable after the update", () => {
    const [base, delayed] = snapshots(loadExample());
    assert.equal(isLegalDuty(["L1", "L2", "L3"], base.timetable), true);
    assert.equal(isLegalDuty(["L1", "L2", "L3"], delayed.timetable), false);
    assert.ok(!planDay(loadExample()).plans[1].selected.includes("P1"));
  });
});

describe("update order", () => {
  test("updates accumulate", () => {
    // nudge-L4 alone would leave P1 legal, but L3 is still delayed from the
    // update before it, so P1 must stay unusable.
    const { plans } = planDay(exampleWithUpdates(DELAY_L3, NUDGE_L4));
    assert.equal(plans[2].snapshot, "nudge-L4");
    assert.ok(!plans[2].selected.includes("P1"));
    assert.equal(plans[2].status, "PARTIAL");
  });

  test("a later update can make a duty usable again", () => {
    const { plans } = planDay(exampleWithUpdates(DELAY_L3, NUDGE_L4, RECOVER_L3));
    assert.deepEqual(plans.map((p) => p.status), ["COMPLETE", "PARTIAL", "PARTIAL", "COMPLETE"]);
    assert.deepEqual(sorted(plans[3].selected), ["P1", "P4"]);
  });

  test("one plan per snapshot, in input order", () => {
    const { plans } = planDay(exampleWithUpdates(RECOVER_L3, DELAY_L3, NUDGE_L4));
    assert.deepEqual(plans.map((p) => p.snapshot), ["base", "recover-L3", "delay-L3", "nudge-L4"]);
  });

  test("no updates gives only the base plan", () => {
    const { plans } = planDay(exampleWithUpdates());
    assert.deepEqual(plans.map((p) => p.snapshot), ["base"]);
  });

  test("input is not modified", () => {
    const data = loadExample();
    const before = structuredClone(data);
    planDay(data);
    assert.deepEqual(data, before);
  });
});

describe("edge cases", () => {
  test("empty timetable is complete", () => {
    const { plans } = planDay({ legs: [], proposals: {}, updates: [] });
    assert.deepEqual(plans, [{ snapshot: "base", selected: [], uncovered: [], status: "COMPLETE" }]);
  });

  test("no proposals leaves every leg uncovered", () => {
    const data = { legs: [leg("L1", "A", "B", 0, 20), leg("L2", "C", "D", 5, 30)], proposals: {}, updates: [] };
    const [plan] = planDay(data).plans;
    assert.deepEqual(plan.selected, []);
    assert.deepEqual(sorted(plan.uncovered), ["L1", "L2"]);
    assert.equal(plan.status, "PARTIAL");
  });

  test("a leg in no proposal is always uncovered", () => {
    const data = loadExample();
    data.legs.push(leg("L6", "Q", "R", 0, 20));
    const [plan] = planDay(data).plans;
    assert.deepEqual(plan.uncovered, ["L6"]);
    assert.equal(plan.status, "PARTIAL");
  });

  test("a repeated leg ID is reported, not silently merged", () => {
    const data = { legs: [leg("L1", "A", "B", 0, 20), leg("L1", "C", "D", 5, 30)], proposals: {}, updates: [] };
    assert.throws(() => planDay(data), /leg ID "L1" appears more than once/);
  });

  test("an update for an unknown leg is reported clearly", () => {
    const data = exampleWithUpdates({ name: "typo", leg: "L9", depart: 0, arrive: 10 });
    assert.throws(() => planDay(data), /update "typo" refers to unknown leg "L9"/);
  });

  test("a duty ID that is also an Object method name works", () => {
    const data = { legs: [leg("L1", "A", "B", 0, 20)], proposals: { toString: ["L1"] }, updates: [] };
    assert.deepEqual(planDay(data).plans[0].selected, ["toString"]);
  });
});

describe("command line", () => {
  function runCli(...args) {
    return spawnSync(process.execPath, ["src/cli.js", ...args], { cwd: PROJECT_ROOT, encoding: "utf8" });
  }

  test("planner prints valid JSON", () => {
    const result = runCli(EXAMPLE_PATH);
    assert.equal(result.status, 0, result.stderr);
    const { plans } = JSON.parse(result.stdout);
    assert.deepEqual(sorted(plans[0].selected), ["P1", "P4"]);
  });

  test("--validate accepts the planner output and rejects a stale plan", () => {
    const good = planDay(loadExample());
    const stale = structuredClone(good);
    stale.plans[1] = { ...good.plans[0], snapshot: "delay-L3" };

    const dir = mkdtempSync(join(tmpdir(), "crew-planner-"));
    try {
      const goodPath = join(dir, "good.json");
      const stalePath = join(dir, "stale.json");
      writeFileSync(goodPath, JSON.stringify(good));
      writeFileSync(stalePath, JSON.stringify(stale));

      const accepted = runCli(EXAMPLE_PATH, "--validate", goodPath);
      assert.equal(accepted.status, 0, accepted.stdout);
      assert.match(accepted.stdout, /ACCEPTED/);

      const rejected = runCli(EXAMPLE_PATH, "--validate", stalePath);
      assert.equal(rejected.status, 1, rejected.stdout);
      assert.match(rejected.stdout, /spans 95 min/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("a missing file gives a one-line error, not a crash", () => {
    const missingInput = runCli("no-such-input.json");
    assert.equal(missingInput.status, 2);
    assert.equal(missingInput.stderr.trim(), "error: cannot read no-such-input.json: no such file");

    const missingPlans = runCli(EXAMPLE_PATH, "--validate", "no-such-plans.json");
    assert.equal(missingPlans.status, 2);
    assert.equal(missingPlans.stderr.trim(), "error: cannot read no-such-plans.json: no such file");
  });

  test("a file that is not JSON gives a one-line error", () => {
    const dir = mkdtempSync(join(tmpdir(), "crew-planner-"));
    try {
      const badPath = join(dir, "bad.json");
      writeFileSync(badPath, "this is not json");
      const result = runCli(badPath);
      assert.equal(result.status, 2);
      assert.match(result.stderr, /cannot read .*bad\.json: not valid JSON/);
      assert.doesNotMatch(result.stderr, /at readFileSync|node:internal/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("bad input gives a one-line error, not a crash", () => {
    const dir = mkdtempSync(join(tmpdir(), "crew-planner-"));
    try {
      const inputPath = join(dir, "input.json");
      writeFileSync(inputPath, JSON.stringify(exampleWithUpdates({ name: "typo", leg: "L9", depart: 0, arrive: 10 })));
      const result = runCli(inputPath);
      assert.equal(result.status, 2);
      assert.equal(result.stderr.trim(), 'error: update "typo" refers to unknown leg "L9"');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("prints usage for bad arguments", () => {
    const result = runCli();
    assert.equal(result.status, 2);
    assert.match(result.stderr, /usage:/);
  });
});
