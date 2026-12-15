# Two-crew duty planner

Chooses which proposed duties two crews should fly, replans after each time
update, and validates every plan before returning it.

Requires Node.js 18 or newer. There are no dependencies, so `npm install` is
not needed.

## Run the planner

From this folder:

```sh
node src/cli.js examples/example_input.json
```

(`npm run plan -- examples/example_input.json` does the same.)

Output for the supplied example:

```json
{"plans": [
  {"snapshot":"base","selected":["P1","P4"],"uncovered":[],"status":"COMPLETE"},
  {"snapshot":"delay-L3","selected":["P2","P4"],"uncovered":["L3"],"status":"PARTIAL"}
]}
```

## Validate a supplied plan file

The validator can be called on its own, as a function or from the command line.
It checks a `{"plans": [...]}` file against the input and exits with 0 if the file is
accepted and 1 if it is rejected, listing every problem found:

```sh
node src/cli.js examples/example_input.json > plans.json
node src/cli.js examples/example_input.json --validate plans.json
```

From JavaScript:

```js
import { loadInput, planDay, snapshots, validatePlan } from "./src/index.js";

const data = loadInput("examples/example_input.json");
const { plans } = planDay(data);
snapshots(data).forEach(({ name, timetable }, i) => {
  console.log(name, validatePlan(plans[i], name, timetable, data.proposals)); // [] means accepted
});
```

## Run the tests

```sh
npm test
```

This runs Node's built-in test runner (`node --test`) on `tests/*.test.js`.

| Required test | Where |
|---|---|
| Exact boundary (15-minute gap, 90-minute span) | `tests/rules.test.js`: "connection time", "duty span" |
| Taking the longest duty first loses coverage | `tests/selection.test.js`: "taking the longest duty first loses coverage" |
| A plan that becomes invalid after an update | `tests/validator.test.js`: "base plan is rejected once L3 is delayed" |
| The changed-time example from DECISIONS.md | `tests/decisions-example.test.js` |

## Layout

| Path | Contents |
|---|---|
| `src/model.js` | Legs, timetables, applying updates, loading input |
| `src/rules.js` | Duty rules (stations, 15-minute connections, 90-minute span), waiting time, shared legs |
| `src/selection.js` | `chooseBestPlan` and its ranking key `planScore` |
| `src/validator.js` | `validatePlan`: checks one plan against its timetable |
| `src/runner.js` | `planDay`: base plan, then one plan per update, each validated |
| `src/cli.js` | Command-line entry point |
| `src/index.js` | Everything callable from other code |
| `tests/` | Unit and end-to-end tests |
| `examples/example_input.json` | The input supplied with the assignment |
| `DECISIONS.md` | Written answers |

## Interpretation of the rules

- Both limits are inclusive. A 15-minute connection and a 90-minute duty are legal.
- Waiting time is the sum of the gaps between consecutive legs inside the chosen
  duties. A one-leg duty waits 0 minutes.
- Updates accumulate. Each update is applied on top of all earlier ones.
- When plans tie on coverage, crews and waiting, the first combination in
  proposal order is returned, so output is repeatable.
- `uncovered` lists legs in input order.
- If the planner's own plan fails validation, `planDay` throws
  `PlanValidationError` instead of returning it.
