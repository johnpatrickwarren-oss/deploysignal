# Plan F — ADR 0001 implemented: a twin rollback may fail a rollout, for an eligible session only

- **Date:** 2026-12-26. **Repo:** deploysignal. **After** Plan E merges; parallel with Plan G.
  Task 0 also waits for Plan N's verdict: ADR 0001 D1 item 6 needs the `no_response` A/A, and if N1 or
  N4 fails the construction is not eligible as registered and Task 7 changes.
- **Spec:** `decisions/0001-twin-rollback-authority.md` (ACCEPTED 2026-10-03), D1–D5 and §6. This
  plan adds no decision of its own. Where the ADR leaves a wire detail open, Task 0 puts options to
  John and stops.
- **Engine:** pin stays `v0.13.0-pre`. No engine change.
- **Branch:** `wt/twin-authority-f`. PR against `main`, not merged.

Every task is test-first: the failing test is written and run red before the code.

## Task 0 — the wire contract, as `decisions/0003-twin-authority-wire.md` (PROPOSED). Stop for John.

ADR 0001 fixes what must hold. It does not fix how a session states it. Draft ADR 0003 with these
five questions, the options, and the recommendation; open a text-only PR; implement nothing until
John accepts.

| # | Question | Options | Recommended |
|---|---|---|---|
| W1 | Conditions the gate cannot observe (tick length, warm-up excluded, tasks per arm; D1 items 3, 7) | 1. declared on `twin_arm` (`tick_seconds`, `warmup_ticks_excluded`, `tasks_per_arm`), checked for the eligible values, stored on the record · 2. measured by the gate (tick spacing from `emitted_at_ts`, tasks from the source adapter) · 3. declared once per service in the store | 1, plus a refusal when `emitted_at_ts` spacing contradicts `tick_seconds`. D1 item 7 already says the session declares its tasks per arm |
| W2 | Which metric counts unanswered requests (D1 item 6) | 1. `counts_unanswered: true` on a `rate` metric · 2. the reserved id `no_response` · 3. a flag set by the source adapter | 1. The Prometheus path needs it for a mesh or client failure counter with any id |
| W3 | Qualification bookkeeping (D2: 30 A/A sessions, at most 1 rollback) | 1. the first 30 completed A/A sessions per (service, configuration hash) decide; a failed screen stays failed until the configuration changes or a logged operator reset · 2. the most recent 30 · 3. a sequential rule | 1. D2's stated error rates (0.999, 0.99, 0.96, 0.77) are computed for exactly 30 with at most 1; a rolling window re-runs the screen until it passes |
| W4 | What marks a session as A/A | 1. `qualification: true` on create, operator-attested, always advisory · 2. caller-supplied version strings compared by the gate · 3. offline import of a study's run records | 1 |
| W5 | What an authority session serves when the engine says `proceed` (D3) | 1. exactly what a shadow session serves, with `proceed_authority: "advisory"` in the twin block · 2. hold (−1) until `max_ticks`, then 0 · 3. pass on engine `proceed` | 1. Option 3 contradicts D3 |

The configuration hash (W3) covers what D2 says expires a qualification: the metric set with
margins and `counts_unanswered`, `canary_weight`, `alpha_rollback`, `alpha_srm`, `max_ticks`,
`tick_seconds`, `warmup_ticks_excluded`, `tasks_per_arm`.

## Task 1 — types, schema, parsing

- `TwinArmProfile` (`engine/types/_config-profiles.ts:122`), `profiles/schema/profile.schema.json`
  (`twin_arm`, `:381`), and the gate's shape checks (`ARM_KEYS`, `METRIC_KEYS`,
  `service/gate-http/_gate-twin.ts:64-65`): the fields ADR 0003 accepts, all optional, absent means
  today's advisory session byte for byte.
- Test: every existing twin test passes unchanged; an unknown field is still a 400.

## Task 2 — the constant and the predicate

- `engine/guarantees.ts:189`: `TWIN_ARM_AUTHORITY = 'rollback_when_eligible'`.
- `twinEligibility(arm, qualification) → { eligible, failed[] }`, pure, beside the constant. One
  failed code per D1 item: split and guard (1), a `sign` metric without a margin (2), tick, bake
  length and warm-up (3), `alpha_rollback` above 0.05 (4), service not qualified (5), no metric
  counting unanswered requests (6), tasks per arm undeclared (7).
- Test `test/twin-eligibility.test.ts`: the study configuration is eligible; each condition broken
  alone yields exactly its code; an unmargined `sign` metric is refused (the 12/44 case).

## Task 3 — the qualification store

- `service/session/qualification-store.ts`, in the lifecycle store's directory, in the manner of
  `service/session/self-calibration.ts`: A/A session results per service and configuration hash, the
  summary `{ sessions, rollbacks, qualified, decided_at, config_hash }`, expiry on a changed hash.
- Test: 30 sessions with 0 or 1 rollback qualify; 2 do not; 29 do not; a changed margin, split, metric
  set or task count reads unqualified; the record lists run ids, verdicts and dates (D2).

## Task 4 — session create and the served verdict

- `TwinSessionRuntime.begin` (`_gate-twin.ts:226`): a request for `authority: "rollback"` runs
  `twinEligibility`. Eligible: the record is `mode: 'enforce'` (`:250` sets `'shadow'` today) and the
  201 body carries the authority and the conditions checked. Not eligible: refused with the failed
  codes, never downgraded (D1).
- `persist` (`:302-322`): for an enforce session a `rollback` writes `shadow: false`, sets the
  deployment phase as a non-twin rollback does, and enters the audit record with its `detector_id`
  (`twin_<kind>_<id>`). `twinVerdictBlock` (`:327`) and the tick response (`authority`,
  `engine/gates/_health-twin.ts:181`) state the session's authority, not the constant.
- Test, rewritten `test/twin-authority.test.ts`: default sessions behave as the existing tests
  say; an eligible session's rollback reaches `GET /v1/verdict` as code 1; an ineligible request is
  refused at create; `qualification: true` sessions are always advisory.

## Task 5 — proceed stays advisory (D3)

Test: an enforce session driven to engine `proceed` serves what ADR 0003 W5 accepted, and no field
says the rollout is approved. Every real run used `alpha_proceed` 1e-12; say so in the test's header.

## Task 6 — policy gates on twin sessions (D4)

- `evaluateHealth`'s twin branch (`engine/gates/health.ts:88-91`) and `evaluateTwinOnly`
  (`engine/gates/_health-twin.ts:205`) run the `POLICY_GATE_IDS` rules with their existing effect and
  nothing else from the rule table. The gate service's twin sessions carry `flags: {}` today
  (`_gate-twin.ts`, `beginInput`): accept the caller's `scenario.flags` on create, as non-twin
  sessions do (`service/gate-http/_gate-session-runtime.ts:134,411`).
- Test `test/twin-policy-gates.test.ts`: a twin session failing the artifact policy rolls back with
  the twin holding; Families A–E and the structural rules still do not run beside the twin.

## Task 7 — `no_response` in the CloudWatch source (D1 item 6)

- `service/sources/cloudwatch.ts`: an optional `noResponseId` (default `null`). Per target group,
  `RequestCount` minus the target 2xx, 3xx, 4xx and 5xx sums, floored at 0, as a `rate` observation
  over `RequestCount`. Reference construction: `studies/twin-fault-shapes/harness/run-real.mjs:63,107`.
  Fake client only; no live AWS call.
- Test: the subtraction, the floor, a missing status series read as missing (not as zero).

## Task 8 — the surfaces D5 keeps advisory

- CodeDeploy: `decideStatus` (`integrations/codedeploy/after-allow-traffic.ts:218-222`) honours
  `enforce` whenever the gate states a non-advisory authority. After Task 4 that condition can be
  true, and D5 says the hook stays advisory until a registered end-to-end run. The hook's client
  passes the caller's `twin_arm` through (`twin-gate-client.ts:35`): it refuses one that requests
  authority, and `decideStatus` gains a `CODEDEPLOY_HOOK_AUTHORITY = 'advisory'` guard. Test both.
- Argo: `service/gate-http/argo/twin-analysis-template.yaml` unchanged (`dryRun`);
  `test/twin-argo-template.test.ts` stays green untouched.

## Task 9 — the record

- `test/twin-dormancy.test.ts` restated for the new contract. `DORMANCY.md` Plan B: `dormant` →
  `conditional-active`, this ADR and ADR 0003 as the mechanism.
- `service/gate-http/README.md`: authority sessions, eligibility codes, qualification.
  `test/twin-argo-template.test.ts:74-75` reads this file: keep the template's advisory statement.
- `README.md`: the twin cell of Plan G's authority table. `audit/SCHEMA.md`: the twin rollback record.
- Full suite; counts reported. Wiki after John merges: WORKLIST C84, `log.md`; discuss first.

## Not in this plan

A rule for choosing the margin; authority for Argo or CodeDeploy; any proceed authority; the
organic-errors study that would let ADR 0001 §4's first bullet be restated. The rewritten tests would
trip the uncommitted `no-test-file-weakening` invariant on the laptop if it is committed first.

## Report back

After Task 0: the ADR 0003 PR URL, then stop. After Task 9: PR URL and number, suite counts, and
anything not done.
