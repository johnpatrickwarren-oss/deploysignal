# Report — the twin gate's real-service A/A with the unanswered-requests metric declared, one task per arm (`2026-10-twin-aa-noresponse`, AA-nr cell, T3)

- **Study id:** `2026-10-twin-aa-noresponse`. Register: knowledge `WORKLIST.md` C84 (the `no_response` line).
- **Registration:** `PREREGISTRATION.md` at `d0ad1c5` (PR #176), the runner, analysis and replay at
  `ec066e3` (PR #177), Amendment 1 (the pins) at `b692e2c` (PR #181), all before run 0. Verdicts
  below are recorded **as computed**; no bar moved.
- **Who analysed it:** the runs were designed and driven in October by the sessions that wrote the
  registration. The analysis ran on 2026-12-27, 63 days after the cell closed, by a different
  Claude session working for the project's owner, from the plan
  `docs/superpowers/plans/2026-12-26-noresponse-close-n.md`. Nobody outside that loop has reviewed
  the registration, the runs or this text.
- **Runs:** 100 executable AA-nr runs, 2026-10-24 06:50:40Z (first arm-ready) to 2026-10-25
  17:06:44Z (last runner exit), four lanes, **one Fargate task per arm**, 25 runs per lane, global
  run indices 464–563. Image `old-v3-20261001`, 503 fraction 0.005 and **`RESET_FRACTION` 0.005**
  in every arm, the p99 `sign` metric with `margin: { relative: 0.10 }`, three metrics (threshold
  60). Runner `harness/run-real.mjs` at DeploySignal `b692e2c`, engine `v0.13.0-pre` resolved
  `de25786c…`, Node v24.21.0. Per-run files `results/runs/`, driver logs `results/operator/`,
  CloudTrail evidence `results/evidence/cloudtrail-write-events.json`, analysis
  `results/run-20261227T054012Z/`.
- **Pin verified (Amendment 1):** all 100 run manifests name `b692e2c` and engine `0.13.0-pre`
  `de25786c…`; the eight registered tree hashes match at `b692e2c` (analysis `f32d337a…`, harness
  `f689868b…`). Every run's task-definition revision is its lane's recorded `twin-aa-l<N>:4` (V9).
- **The analysis script was committed before run 0** (`committed_before_run_0: true`) and ran
  unmodified at `b692e2c` (`analysis_tracked_changes: []`). **The registered replay did not
  produce its file** (§3, §4).

## 0. The headline

**N1: PASS**, 0 of 100 (one-sided 95% upper bound **0.030**, against a bar of at most 10 of 100).
**N2: PASS** (0 sample-ratio halts in 100 attempts). **N3: PASS** (0). **N4: PASS**: the median
per-run mean of unanswered requests per scored tick is **6.10 in the canary arm and 6.10 in the
control arm**, inside the registered [3, 12]. 100 attempts, 100 executable, 0 void (V1–V10), 0
deploy failures, 0 authority violations. The W0 session held in all 100.

Per §4 of the registration: with N1 and N4 holding, the `no_response` construction has a measured
A/A at one task per arm, under a base rate from one injected source, and a service's D2
qualification (ADR 0001) may count it.

## 1. Endpoints, as registered

| Endpoint | Registered | Observed | Verdict |
|---|---|---|---|
| N1 false rollback | ≤ 10 of 100 executable (B 0.1062); stop at 11 | 0/100 (upper bound 0.030) | **PASS** |
| N2 sample-ratio halts | ≤ 2 of attempted | 0 of 100 | **PASS** |
| N3 sensitivity count | ≤ 10 | 0 | **PASS** |
| N4 base rate delivered | median unanswered per tick in [3, 12] per arm | canary 6.10, control 6.10 | **PASS** |

| Lane | Stratum (report-only) | Baseline / canary AZ | Executable | Rollback | Median p99 ratio (canary / control) |
|---|---|---|---|---|---|
| 0 | S | 1a / 1a | 25 | 0 | 0.999 |
| 1 | S | 1b / 1b | 25 | 0 | 1.000 |
| 2 | X | 1a / 1b | 25 | 0 | 0.998 |
| 3 | X | 1b / 1a | 25 | 0 | 0.996 |

Void rules: V1–V5 from the runner's record, none. V8 (a scored tick's control p99 outside
20–400 ms), none; the per-run median control p99 ran 75.3–78.4 ms (median 76.4). V9, none: every
run's two tasks are on `twin-aa-l<N>:4`, the revision written to
`results/operator/cell-revisions.json` before run 0. V10, none: every run's driver record places
its two tasks in the AZs of the table above.

V6/V7, from the CloudTrail file (1,347 write events over 2026-10-24 06:30Z – 2026-10-25 17:30Z;
four identities: the laptop operator user for the lane deploys and the pre-flight, 23 events
between 06:30:10Z and 06:49:22Z, all before run 0 at 06:49:51Z; the operator instance's role;
ECS's service-linked role; `ecs.amazonaws.com`), evaluated on 100 of 100: no write event on a
lane's resources inside any run's (arm-ready, runner-exit) interval.

Lane-less events (the onebox study's Amendment 3: listed, decide nothing). 85 of the 100 runs have
at least one ECS `TaskCreated` inside their interval, 323 in all; ECS-emitted task events name no
lane. As in the onebox study they are the other lanes' scale-ups. Over the cell: 210 `TaskCreated`
= 8 before run 0 + 2 × 100 scale-ups + 2 more; every one after run 0 follows a driver `scale` by at
most 120 s; every one of the 100 runs logged exactly two `RegisterTargets` on its own lane between
its `scale` and its arm-ready. I did not place the 2 extra launches.

Traffic: 1,221 requests per arm per tick on average in both arms; 6.10 / 6.10 target 5xx per
tick; pooled target 5xx 36,618 of 7,323,416 (canary) and 36,622 of 7,325,398 (control), 0.0050
each. The largest rollback e-value on any scored tick of any run was 1.02 for `http_5xx`, 2.25 for
`p99_latency` and 1.01 for `no_response`, against a threshold of 60. The largest final sample-ratio
e-value was 1.088, against 1,000.

`no_response` readouts (report-only): the detector fired in 0 of 100 runs. Pooled unanswered
requests 36,617 of 7,323,416 (canary) and 36,634 of 7,325,398 (control), 0.0050 each. The per-run
mean per tick ran 6.05–6.17 on the canary and 6.05–6.18 on the control; the two arms' per-run
means differ by at most 0.083. No scored tick had zero events in both arms. No tick had one arm's
count above the other's by more than 10, in either direction: the publication offsets R1 named did
not appear at that size. The per-run share of scored ticks with canary p99 beyond the 10% margin
ran 0.000–0.150 (median 0.033).

## 2. Predictions

- **R1 held:** N1 holds with 0 rollbacks (registered 0 to 3).
- **R2 held:** `twin_rate_no_response` fired in 0 of 100 runs (registered at most 2).
- **R3 held:** N4 holds at 6.10 and 6.10 (registered between 5 and 8 in each arm).
- **R4 held:** 0 halts.
- **R5 held on the post-hoc replay; the registered replay did not complete** (§3): the two-metric
  replay gives 0 rollbacks (registered 0 or 1).

## 3. The replay (report-only, no verdict): the registered script failed its own check

`analysis/replay.mjs`, committed before run 0, steps each run's 60 stored scored tick bodies
through the engine's gate at the pin twice, with the three registered metrics and without
`no_response`. It printed `replay as_run: 0/100 rollbacks` and
`replay without_no_response: 0/100 rollbacks`, then exited 1 with "does not reproduce 100 run(s)"
and wrote no `replay.json`.

The failure is in the script's self-check, not in the replay. It compares the engine's verdict
word with the gate's. A run that reaches `max_ticks` undecided is `inconclusive` in the engine and
`hold` in the gate's record (`TWIN_VERDICT_MAP`, `engine/gates/_health-twin.ts:40-46`), so the
comparison is false for 100 of 100 runs. The onebox study's replay compared rollback counts and
passed. This script's check is new for this study. Its smoke test before registration ran on the
fault study's `AB-reset-nr` runs, which rolled back, and `rollback` is the same word in both
vocabularies (knowledge `log.md`, 2026-10-20: "replay 21/21 as run").

**Post-hoc, not registered** (John's decision, 2026-12-26: leave the registered script untouched,
add a labelled copy): `analysis/replay-posthoc.mjs` is `replay.mjs` with that one comparison made
in the gate's vocabulary. `diff` shows every difference. Its output,
`results/run-20261227T054012Z/replay-posthoc.json` (`post_hoc: true`):

| Replay | Metrics | Rollbacks of 100 | Runs not reproduced |
|---|---|---|---|
| as run | `http_5xx`, `p99_latency`, `no_response` (threshold 60) | 0 | 0 |
| without `no_response` | `http_5xx`, `p99_latency` (threshold 40) | 0 | — |

Declaring the third metric cost nothing here: neither configuration rolled back.

A stronger check than the verdict comparison, also post-hoc (`analysis/check_report.mjs`): the
engine at the pin, stepped over the stored tick bodies, reproduces **every** stored rollback
e-value and sample-ratio e-value the gate served, 18,000 and 6,000 values, with a largest
difference of 0 in the log.

## 4. Deviations and notes

- **The registered replay did not complete** (§3). Its defect and the post-hoc copy are stated
  there. No endpoint depends on it.
- **The gate restart Amendment 1 promised is not on record.** Amendment 1: "The gate is restarted
  from the run commit and its start time and `git rev-parse HEAD` recorded."
  `results/operator/START.log` carries `NORESPONSE_START 2026-10-24T06:49:51Z operator HEAD
  b692e2c…` and no `GATE_RESTART` line after the onebox study's (2026-10-03T00:37:39Z, `aae042d`).
  A run's `gate_healthz` records no commit. So the commit the gate process ran is not established
  by the artifacts. What is established: between `aae042d` and `b692e2c`, `git diff` is empty for
  `service/gate-http/_gate-twin.ts`, `engine/gates`, `engine/guarantees.ts` and `service/sources`
  (the two files that differ under `service/gate-http` are `README.md` and
  `_gate-session-runtime.ts`, ADR 0002's field, as Amendment 1 disclosed); and the pinned engine
  reproduces every e-value the gate served (§3). Either commit computes these verdicts identically.
- **The analysis ran late and elsewhere.** The cell closed 2026-10-25 17:10:38Z (the watcher's
  "all drivers done"); the artifacts were retrieved to the operator's laptop on 2026-11-01 before
  the AWS lanes were deleted (knowledge `log.md`, 2026-11-01), and sat there untracked until
  2026-12-27. The analysis ran in a cloud
  workspace on a copy: 508 files whose sha256 manifest matched the laptop's working tree
  (`551f7a817060f75e…` over the sorted per-file hashes) before anything below was changed. The
  analysis ran on Node v22.24.0; it reads JSON and steps the engine's arithmetic.
- **The driver logs under `results/operator/` have the account id redacted**, as in the onebox
  study: 100 files under `results/operator/runs/`, replaced with `<acct>` after the registered
  analysis had run on the files as retrieved. Re-run on the redacted files, the analysis wrote a
  byte-identical `endpoints.json` and `runs.json`; that second output was discarded. The committed
  files' manifest hash is `4cf582a59c6cc6f7…`. `START.log` is the operator instance's shared log
  and also carries the earlier studies' lines.
- Every run manifest lists one tolerated dirty path, `tools/calibrate/_calibrate-constants.js`,
  with the empty diff's hash (no change), as in the onebox study.
- The cell stop (11 rollbacks) never came close: `results/operator/noresponse-watch.log` shows 0
  rollbacks at every five-minute tally.

## 5. What this establishes, and what it does not

Established (T3; one synthetic service at a p99 of about 76 ms, one region with two AZs, one seeded
load generator, one Fargate task per arm, 60-tick bake): with `http_5xx` and `no_response` as
`rate` metrics and p99 as a `sign` metric with a 10% relative margin, the twin gate produced no
false rollback in 100 identical deployments while each arm left about 6 requests per tick
unanswered, and no sample-ratio halt. ADR 0001 D1 item 6's metric has the A/A the item requires,
at one task per arm, under the base rate this study injected.

Not established, and the first item limits how far N1 reaches. **The base rate is a counter, not
an error process.** `RESET_FRACTION` destroys the socket on an evenly spaced fraction of each
process's requests (`studies/twin-aa-real/infra/service/server.mjs:24-25,43`), so each arm's
unanswered count is a fixed fraction of its own traffic: the two arms' per-run means agree within
0.083 of a request per tick and the largest `no_response` e-value on any tick was 1.01. N1 therefore
measures routing, counting, the subtraction and its publication offsets. It does not measure
whether unanswered requests that arrive in bursts on one task leave the arms exchangeable; the
registration disclosed that only one source is injected (§0 (c)). Also not established: a quiet
service, where the metric takes no step; four or more tasks per arm with this metric; a fast
service; power at one task per arm; regions; the proceed side (`alpha_proceed` 1e-12, every run
ends `hold`); a rate finer than the bar resolves (the bound after 0 of 100 is 0.030); the
product's own CloudWatch source, which does not compute `no_response` (the study's runner does).
Authority is unchanged (`TWIN_ARM_AUTHORITY` advisory).
