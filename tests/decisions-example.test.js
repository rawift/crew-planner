// Test for the changed-time example in DECISIONS.md, question (b).
//
// TODO:
//   1. Save your example as examples/my_example.json, in the same format as
//      examples/example_input.json, with exactly one update.
//   2. Fill in EXPECTED_BEFORE and EXPECTED_AFTER below.
// The test is skipped until both are done.

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { planDay } from "../src/runner.js";
import { PROJECT_ROOT, sorted } from "./helpers.js";

const EXAMPLE_FILE = join(PROJECT_ROOT, "examples", "my_example.json");

const EXPECTED_BEFORE = ["P1", "P2"];
const EXPECTED_AFTER = ["P3", "P4"];

const ready = existsSync(EXAMPLE_FILE) && EXPECTED_BEFORE !== null && EXPECTED_AFTER !== null;

test(
  "best plan switches after the time change in DECISIONS.md",
  { skip: !ready && "add examples/my_example.json and fill in EXPECTED_BEFORE and EXPECTED_AFTER" },
  () => {
    const example = JSON.parse(readFileSync(EXAMPLE_FILE, "utf8"));
    assert.equal(example.updates.length, 1, "the example should change one flight time (one update)");

    const [before, after] = planDay(example).plans;
    assert.deepEqual(sorted(before.selected), sorted(EXPECTED_BEFORE));
    assert.deepEqual(sorted(after.selected), sorted(EXPECTED_AFTER));
    assert.notDeepEqual(sorted(EXPECTED_BEFORE), sorted(EXPECTED_AFTER));
  },
);
