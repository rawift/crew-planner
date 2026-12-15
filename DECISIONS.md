# DECISIONS


## Question a

> How does your code choose between competing duties? Point to the relevant function. Explain why it finds the best combination, or give a specific case it can miss.

### The function that chooses

In [chooseBestPlan](src/selection.js#L50) function in [selection.js](src/selection.js)

### How it chooses, step by step

1. First we remove all illegal duties this line this function [isLegalDuty](src/rules.js#L50) in [rules.js](src/rules.js) file tell weather a duty is legal or not

2. Then we know there is maximum limit of 2 crew so we make all combinations of plan by selecting 0 duty, any 1 duty , any 2 duty because 2 crew at max can do 2 duty (1 duty each), any 1 duty (1 crew is doing  and other is ideal), 0 duty (both are ideal)

   this function [combinations](src/selection.js#L31) in [selection.js](src/selection.js) file return combination of each plan

   For Example

   ```
   legalDuties = [P1, P2, P3, P4] where P1,P2,P3,P4 are ids of legal duty
   combinations(legal, 1) → [P1] [P2] [P3] [P4]
   combinations(legal, 2) → [P1,P2]  [P1,P3] [P1,P4] [P2,P3] [P2,P4]  [P3,P4]
   ```

3. So for each plan which check duties have shared leg or shared flight or not we skip that plan and only calculate score for the rest plans

4. This function [planScore](src/selection.js#L10) in [selection.js](src/selection.js) returns a list, [−legs, crews, wait], number of crew that flies (maximum 2 as per rule), negative of number of leg or flights

5. Then [compareScores](src/selection.js#L21) in [selection.js](src/selection.js) compares the plans one number at a time:
   - First it compares legs covered if they're different that decides it.
   - Only if legs covered is tied does it look at crews.
   - Only if crews is also tied does it look at wait.
   - If all three tied it chooses what comes first in order

### Does it always find the best combination?

It finds best combination as

- It calculate every possible plan is listed
- Only illegel plans are thrown away as per rules
- Every plan is scored by the rules
- The best one so far is always kept


## Question b

> Create a small example of your own. Change one flight time so the best plan changes. Give the chosen duty IDs before and after, the times that matter, and the rule that forces the switch.

### My example

| Leg | From | To | Depart | Arrive |
|-----|------|----|--------|--------|
| F1  | M    | N  | 100    | 120    |
| F2  | N    | O  | 135    | 155    |
| F3  | O    | P  | 170    | 185    |
| F4  | P    | Q  | 215    | 230    |

| Duty | Legs in order |
|------|---------------|
| P1   | F1, F2, F3    |
| P2   | F4            |
| P3   | F1, F2        |
| P4   | F3, F4        |

### The one change

| Leg | Old depart | Old arrive | New depart | New arrive |
|-----|------------|------------|------------|------------|
| F3  | 170        | 185        | 170        | 195        |

F3 departs on time but lands 10 minutes late (update `F3-lands-late`).

### Chosen duty IDs

|        | Duty IDs |
|--------|----------|
| Before | P1, P2   |
| After  | P3, P4   |

### The times that matter

**Before (base timetable):**

- P1 span: 185 − 100 = 85 min (legal, 85 ≤ 90)
- P1 wait: (135 − 120) + (170 − 155) = 15 + 15 = 30 min
- P2 wait: 0 min (one leg)
- P3 wait: 135 − 120 = 15 min
- P4 wait: 215 − 185 = 30 min

P1 + P2 and P3 + P4 both cover all 4 legs with 2 crews, so waiting time decides:

- P1 + P2: 30 + 0 = **30 min** (chosen)
- P3 + P4: 15 + 30 = 45 min

**After (F3 arrives at 195):**

- P1 span: 195 − 100 = **95 min** (illegal, 95 > 90)
- P4 connection: 215 − 195 = 20 min (still legal, 20 ≥ 15)
- P4 span: 230 − 170 = 60 min (legal)
- P3 + P4 wait: 15 + 20 = 35 min, covers all 4 legs (chosen)
- The other choice, P2 + P3, covers only 3 legs (F3 is left uncovered), so it loses on coverage.

### The rule that forces the switch

**Maximum duty span of 90 minutes**, measured from the first departure to the final arrival (the limit is inclusive).

- Before: P1 spans 185 − 100 = 85 min, which is within 90 so P1 is legal and P1 + P2 wins on the lower wait (30 vs 45)
- After: P1 spans 195 − 100 = 95 min, which is over 90, so P1 is illegal and can't be chosen  P3 + P4 is the only plan left that covers all 4 legs so the planner switches to it 


## Question c

> Describe one design choice you considered and an alternative you set aside. Name a test from your submission that would catch a mistake in your chosen approach, and explain how.

### The choice I made

We check every possible plan (brute force). In [chooseBestPlan](src/selection.js#L50) function in [selection.js](src/selection.js) file we use the [combinations](src/selection.js#L31) function to make every plan of 0, 1 or 2 legal duties. Then we skip plans where duties share a leg, score the rest with [planScore](src/selection.js#L10) and keep the best one.

### The alternative I set aside

Greedy approach: sort the legal duties by number of legs and take the longest duty first. Then take the next longest duty that does not share a leg with it, and stop when both crews have a duty.

It is faster and easy to write, but it can miss the best plan. Taking the longest duty first can block two smaller duties that together cover more legs.

For Example (same as in the test)

```
LONG  = [L1, L2, L3]   3 legs
LEFT  = [L1, L4]       2 legs
RIGHT = [L5, L3]       2 legs

Greedy      → takes LONG first, LEFT shares L1, RIGHT shares L3
              so only [LONG] → 3 legs covered

Brute force → checks every pair, LEFT and RIGHT share no leg
              so [LEFT, RIGHT] → 4 legs covered
```

### Why I picked my choice

What we gain

- It always finds the best plan because every plan is checked and nothing is skipped by guessing
- The code is simple and every plan is scored by the same rules (legs, then crews, then wait), so it is easy to check

What we give up

- It is slower because it checks every combination. With 2 crews and n duties it checks n single plans and n × (n − 1) / 2 pairs. For 12 duties that is 12 + 66 = 78 plans, plus the empty plan, which is still very small
- If the number of crews became big, the number of combinations would grow very fast and brute force would get slow. Here the crew limit is 2, so it is not a problem

### The test that would catch a mistake

**Test name:** [taking the longest duty first loses coverage](tests/selection.test.js#L38)

**File:** [tests/selection.test.js](tests/selection.test.js)

**The mistake it catches, and how:**

Mistake: [chooseBestPlan](src/selection.js#L50) stops checking every combination and starts acting greedy. For example it takes the longest legal duty and stops early, or [combinations](src/selection.js#L31) forgets some pairs like [LEFT, RIGHT].

What the test checks

1. It builds the LONG, LEFT, RIGHT example above
2. It runs a greedy function [longestDutyFirst](tests/selection.test.js#L16) and checks that it picks only [LONG] with 3 legs. This proves the example really traps a greedy approach
3. It runs [chooseBestPlan](src/selection.js#L50) and checks that it picks [LEFT, RIGHT] with 4 legs

What would fail: if the mistake were there, [chooseBestPlan](src/selection.js#L50) would return [LONG] (3 legs) instead of [LEFT, RIGHT] (4 legs). So the last two checks, [`assert.deepEqual(sorted(selected), ["LEFT", "RIGHT"])`](tests/selection.test.js#L56) and [`assert.equal(legsCovered(selected, proposals), 4)`](tests/selection.test.js#L57), would fail.