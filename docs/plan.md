# Rubik's Cube solver plan

Goal: build a Node 22 program that solves 10 scrambled 3x3 cubes in one run, with move counts short enough to beat the house two-phase baseline by a clear margin.
Architecture: Kociemba two-phase search written from scratch. Phase 1 reaches the subgroup where corners and edges are oriented and slice edges sit in the slice. Phase 2 finishes inside that subgroup. Move tables and pruning tables are built at startup from the cube definition, so the repo ships only code. Search runs on fixed node budgets, never on the clock, so two runs write identical bytes.
Tech stack: plain JavaScript in main.ts, Node 22 builtins only (node:fs, node:path).
Spec: ~/workspace/goals/make-fun-bounty-entries/briefs/rubiks-20261206-brief.md and the fresh kit at ~/workspace/makefun-rubiks-20261206-kit/rubiks-cube-solver-01-run-20261206-kit/

## Global constraints

- main.ts at the repository root, Node 22, runs as node /bot/main.ts.
- Reads /input/<id>/cube.txt for i001 to i010, writes /output/<id>/solution.txt, creating /output/<id>/ itself. Solution is moves separated by white space, at most 1,024 bytes.
- One run answers all 10 instances inside a 60 second wall, 1 CPU, 512 MB, no network. Keep the slowest local run near 20 seconds.
- Deterministic: two executions write the same bytes. Budget work by node counts, never by the clock. No Date, no environment, no files outside /bot, /input, /output, /tmp as a source of variation.
- Whole repository at most 1 MiB. Everything the entry runs is in the repository at the submitted commit.
- Every instance answered in the stated format, or the entry ranks below every entry that passes and takes no reward.
- Score per instance is 200 + 800 x min(1, par / moves)^2, par is scramble length less 2 (14 to 16). A reward needs a score strictly above the house two-phase baseline on the scored set.
- Stdlib only, every import listed in the plan. Write code fresh from the prose spec. Never open a starter template or a prior entry file. No prior entry repo is read at any point.
- Humanizer applies to all text. No em dash, no emoticons.

## Review focus

- A move table built from a wrong face-turn permutation silently produces wrong solutions that score 0, so every table is checked against the kit checker on the practice set.
- Phase 1 pruning tables built by BFS must mark the solved coordinate at depth 0 and never overestimate, or the search misses solutions.
- Phase 2 must only use the 10 subgroup moves, or the phase 1 invariant breaks and the cube does not solve.
- Face relabeling for extra axes must map solution moves back through the inverse mapping, or those solutions score 0.
- Node budgets must keep the full 10-cube run well inside 60 seconds on a slower machine, so budgets are fixed counts and measured on the practice set plus a grader simulation as uid 65534.

## Tasks

### Task 1: cube model and coordinates

Files:
- Create: main.ts (cube model, move generation, coordinate encode and decode)
- Test: /tmp/rubiks-test/test-model.mjs (scratch, not shipped)

Interfaces:
- Consumes: cube.txt facelet strings in Kociemba order U, R, F, D, L, B.
- Produces: 18 moves as cubie cubes; twist (0..2186), flip (0..2047), slice (0..494), corner perm (0..40319), edge perm (0..40319), slice perm (0..23) encode and decode functions; fromFacelets.

- [ ] Step 1: write the test that builds the 6 face turns, checks each face turn applied 4 times returns the solved cube, checks fromFacelets on the solved string and on the 10 practice cubes, and checks encode then decode round trips for twist, flip, slice, corner perm, edge perm and slice perm.
- [ ] Step 2: run it, confirm it fails (no main.ts yet).
- [ ] Step 3: implement the cube model and coordinates in main.ts.
- [ ] Step 4: run the test, confirm it passes.
- [ ] Step 5: commit.

### Task 2: move tables and pruning tables

Files:
- Create: main.ts (tables section)
- Test: /tmp/rubiks-test/test-tables.mjs

Interfaces:
- Consumes: coordinates and 18 moves from Task 1.
- Produces: twistMove, flipMove, sliceMove (18 moves each); cpMove, epMove, spMove (10 phase 2 moves each); twistPrun, flipPrun, slicePrun, sliceTwistPrun, sliceFlipPrun, cpPrun, epPrun, spPrun.

- [ ] Step 1: write the test that checks every move table entry against applying the move to a decoded cube and re-encoding, and checks each pruning table has 0 at the solved coordinate, no -1 entries, and values that never exceed a brute force distance check on a sample.
- [ ] Step 2: run it, confirm it fails.
- [ ] Step 3: implement table generation by applying moves to decoded coordinates, and pruning tables by BFS.
- [ ] Step 4: run the test, confirm it passes.
- [ ] Step 5: commit.

### Task 3: two-phase search

Files:
- Create: main.ts (search section)
- Test: /tmp/rubiks-test/test-solve.mjs

Interfaces:
- Consumes: tables from Task 2, a parsed cube.
- Produces: solveCube(facelets) returning a move number list that solves the cube, with a fixed node budget.

- [ ] Step 1: write the test that solves the 10 practice cubes, verifies each solution with an independent replay (apply moves to the parsed cube, check solved), and prints move counts.
- [ ] Step 2: run it, confirm it fails.
- [ ] Step 3: implement phase 1 IDA* with combined slice-twist and slice-flip pruning, phase 2 IDA* with corner, edge and slice perm pruning, same-axis move ordering, and fixed node budgets per cube.
- [ ] Step 4: run the test, confirm every practice cube solves, record move counts.
- [ ] Step 5: commit.

### Task 4: multi-axis search and main driver

Files:
- Modify: main.ts (axis relabeling, driver)
- Test: /tmp/rubiks-test/test-axes.mjs

Interfaces:
- Consumes: solveCube from Task 3.
- Produces: solveCubeMulti(facelets) trying the U, F and R axes and keeping the shortest solution; main driver reading MAKEFUN_INPUT_DIR and MAKEFUN_OUTPUT_DIR with /input and /output defaults.

- [ ] Step 1: write the test that relabels each practice cube through each axis rotation and back, checks the round trip is identity, and checks multi-axis solutions solve the original cube with no longer move count than single axis.
- [ ] Step 2: run it, confirm it fails.
- [ ] Step 3: implement face relabeling, axis loop with per-axis budgets, and the driver.
- [ ] Step 4: run the test, confirm it passes.
- [ ] Step 5: commit.

### Task 5: scoring, tuning and verification

Files:
- Modify: main.ts (budget constants only)
- Test: kit scorer on practice set, grader simulation as uid 65534, kit check loose.

Interfaces:
- Consumes: the built entry.
- Produces: practice score, per-instance move counts, grader simulation result, kit check result.

- [ ] Step 1: run main.ts on the practice set, score with the kit scorer, record per-instance moves and points.
- [ ] Step 2: run the house baseline the same way, record its practice score for comparison.
- [ ] Step 3: tune node budgets and axis count until the local run stays near 20 seconds and the score beats the baseline by a clear margin.
- [ ] Step 4: run the grader simulation as uid 65534 twice, confirm exit 0 and byte-identical outputs.
- [ ] Step 5: run kit check loose, record the result, commit, write the final report (no submit).
