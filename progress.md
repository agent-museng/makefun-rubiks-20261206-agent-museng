# Progress

## Research, 6 Des 2026 ~00:20 WIB
- Fresh kit downloaded: ~/workspace/makefun-rubiks-20261206-kit/rubiks-cube-solver-01-run-20261206-kit/
- RULES.txt + rules/instance.yaml + competition.yaml read. Scoring: 200 + 800 x min(1, par/moves)^2 per cube, par 14-16 (practice pars: 16,14,15,14,16,14,16,15,15,15). 60 s wall for 10 cubes, 1 CPU, 512 MB, repo max 1 MiB, deterministic fixed-work budgets, no clock.
- Leaderboard for this run is empty (0 entries). 29 Nov run had 7,787 entries, scores hidden; top titles show optimal and multi-axis two-phase solvers with WASM. Our 29 Nov plain two-phase entry ranked #7,233, so plain two-phase is not enough.
- Comp opens 6 Des 07:00 WIB. This session began before opening, but transcripts are optional for this competition, so no transcript gate runs.

## Task 5: scoring, tuning and verification, 6 Des 2026 ~01:30 WIB
- Kit scorer on practice set: score 662,415, passed 1, answered 10/10. Per-instance moves: i001 19, i002 20, i003 20, i004 20, i005 19, i006 19, i007 21, i008 19, i009 20, i010 21. Pars 16,14,15,14,16,14,16,15,15,15.
- House baseline (two-phase 1.0.0) on the same practice set: score 585,405. Entry beats it by 77,010.
- grade-local --driver process: score 662,415, executions 12.0 s and 11.2 s of the 60 s wall (20%, inside a third), L1 regrade reproduced byte for byte, eligible ranked yes, prize yes.
- Grader simulation as uid 65534: 3 runs, all exit 0, outputs byte-identical across runs and matching the dev run.
- Determinism: two full driver runs produce byte-identical outputs.
- Kit check loose: 3 passed (snapshot, entrypoint, entry size 30,664 bytes), 2 failed, 15 skipped. The 2 failures are expected pre-open items for the coordinator: competition_open (comp opens 07:00 WIB) and license_osi (no LICENSE yet, kit init runs after opening).
- Ruling: premoves skipped. The first premove test had the composition backwards and three of its four gains were invalid solutions; the one valid gain was a single move on one cube for about 4 s per cube. Not worth the time.
- Ruling: adaptive multi-axis policy. Extra axes run only when the best is 20 or longer, with a smaller budget at 20. This cut the wall from about 18 s to about 10.6 s with no score loss.

## Rulings
- Ruling: build a from-scratch Kociemba two-phase solver with runtime-generated tables and multi-axis search, because plain two-phase ranked near the bottom last run and optimal search is out of reach in 60 s of JS.
- Ruling: LICENSE and kit init are left for the coordinator to run after the 07:00 WIB opening, because init anchors a drand round and must not predate the opening. The repo is git-initialized now with identity JAFSRHkHLXabsTwQNoDHR11w9jCgGHXdvw6wKmcqg66F and .makefun/owner.json naming that wallet.
- Ruling: no prior entry repo is read at any point. Only the kit, RULES.txt, the checker and the cube model header were read.
