# ADR 0003 — The wire contract for twin rollback authority: how a session states what ADR 0001 requires

- **Date:** 2026-12-27
- **Status:** PROPOSED. Nothing is implemented. `TWIN_ARM_AUTHORITY` stays `'advisory'`
  (`engine/guarantees.ts`). John decides W1–W5; the implementation plan
  (`docs/superpowers/plans/2026-12-26-twin-authority-f.md`, Tasks 1–9) starts after that.
- **Author and conflict of interest:** written by a Claude session working for the project's
  owner, the same session that wrote the implementation plan. No outside review.
- **Register:** ADR 0001 (ACCEPTED 2026-10-03), D1–D5 and §6; knowledge `WORKLIST.md` C84;
  `DORMANCY.md` "Plan B — randomized twin".
- **Depends on:** study `2026-10-twin-aa-noresponse` (PR #199): N1 PASS, 0 of 100, with N4 holding
  at 6.10 unanswered requests per tick in each arm. ADR 0001 D1 item 6 required that A/A before a
  qualification may count the metric; W2 below assumes it.

## 1. The question

ADR 0001 fixes what must hold before a twin `rollback` may fail a rollout. It does not fix how a
session states those conditions, how the gate records a service's qualification, or what an
authority session serves on the side D3 leaves advisory. Five wire details are open. Each one, once
shipped, is a contract callers build against, so each is decided here and not in a code review.

What exists today, for reference: the session body accepts seven `twin_arm` keys and five metric
keys and refuses any other (`ARM_KEYS`, `METRIC_KEYS`, `service/gate-http/_gate-twin.ts:64-65`);
`TwinArmProfile` carries the same seven (`engine/types/_config-profiles.ts:122-133`); every twin
record is `mode: 'shadow'` (`_gate-twin.ts:250`); a tick may carry `emitted_at_ts` (`:16`).

## 2. Decisions proposed

Every new field is optional. A session that sends none of them is today's advisory session, byte
for byte.

### W1. Conditions the gate cannot observe (D1 items 3 and 7)

Tick length, the warm-up the caller excluded and the tasks per arm are facts about the caller.

1. **Declared on `twin_arm`** as `tick_seconds`, `warmup_ticks_excluded` and `tasks_per_arm`,
   checked against the eligible values (60; at least 15; an integer of one or more), stored on the
   session record. The gate also refuses a tick whose `emitted_at_ts` spacing contradicts
   `tick_seconds`. **Recommended.** D1 item 7 already says the session declares its tasks per
   arm, and a declaration on the record is what a later audit reads.
2. Measured by the gate: tick spacing from `emitted_at_ts`, task counts from the source adapter.
   Warm-up cannot be measured this way, and the gate has no source adapter in the HTTP path.
3. Declared once per service in the qualification store. A session then cannot differ from its
   service's declaration, and a caller that changes its bake is not caught.

Limit of option 1: a declaration is an attestation. The spacing check catches a wrong
`tick_seconds`; nothing catches a wrong `warmup_ticks_excluded` or `tasks_per_arm`.

### W2. Which metric counts unanswered requests (D1 item 6)

1. **`counts_unanswered: true` on a `rate` metric.** **Recommended.** A Prometheus caller
   satisfies item 6 with a mesh or client failure counter under any id.
2. The reserved metric id `no_response`. Simple, and it forces one name on every source.
3. A flag set by the source adapter. The gate's HTTP path has no adapter; the flag would be
   another caller attestation with one more hop.

Limit: the gate cannot verify that the flagged metric counts what the flag says. The only
construction with an A/A is the ALB subtraction the studies' runner computed
(`studies/twin-aa-noresponse/REPORT.md`), and the product's own sources do not compute it
(`service/sources/cloudwatch.ts`, `prometheus.ts`). Until one does, an eligible session's
unanswered-requests metric comes from caller code this repo has not tested.

### W3. Qualification bookkeeping (D2: 30 A/A sessions, at most 1 rollback)

1. **The first 30 completed A/A sessions per (service, configuration hash) decide.** A failed
   screen stays failed until the configuration changes or an operator reset, which is logged with
   a reason and counted on the record. **Recommended.** D2's stated error rates (rejects a true
   rate of 0.27 with probability 0.999 and 0.20 with 0.99; passes 0.01 with 0.96 and 0.03 with
   0.77) are the binomial tail for exactly 30 sessions with at most 1 rollback.
2. The most recent 30. A rolling window re-runs the screen until it passes, and the stated
   rates no longer describe it.
3. A sequential rule (stop early on 2 rollbacks, or on enough clean sessions). Shorter on
   average; it needs its own error-rate statement, which D2 does not contain.

The configuration hash covers what D2 says expires a qualification: the metric set with margins
and `counts_unanswered`, `canary_weight`, `alpha_rollback`, `alpha_srm`, `max_ticks`,
`tick_seconds`, `warmup_ticks_excluded` and `tasks_per_arm`.

Limit of option 1: the reset is the same loophole as option 2 at a slower rate. The record
therefore serves the number of resets beside `qualified`, so a reader sees a screen passed on
its third attempt for what it is.

### W4. What marks a session as an A/A session

1. **`qualification: true` on create.** Operator-attested, always advisory, counted toward W3
   when it completes. **Recommended.**
2. Caller-supplied version strings for each arm, compared by the gate. Still an attestation,
   with a comparison that adds no evidence.
3. Offline import of a study's run records. It keeps the gate out of the loop, and the
   qualification record then rests on files the gate did not write.

Limit: the gate cannot verify that both arms ran the same version. A session marked
`qualification: true` on a real change counts a real regression's rollback against the screen
(it fails safe); a session not marked on an A/A deploy is not counted.

### W5. What an authority session serves when the engine says `proceed` (D3)

1. **Exactly what a shadow session serves today, with `proceed_authority: "advisory"` in the
   twin block.** **Recommended.** D3: an eligible session can veto a rollout and cannot approve
   one.
2. Hold (−1) until `max_ticks`, then 0. It makes every clean authority session run its full
   bake, which no study measured as a behaviour.
3. Pass on engine `proceed`. It contradicts D3: no real run has tested a proceed verdict.

## 3. What this ADR does not decide

- D1–D5. They are ADR 0001's and unchanged.
- The CodeDeploy hook and the Argo template (D5). The hook's `enforce` option takes effect when
  the gate states a non-advisory authority
  (`integrations/codedeploy/after-allow-traffic.ts:218-224`), so the first authority session
  would arm it. The implementation plan's Task 8 closes that before the constant changes; it is a
  code guard, not a wire field.
- Shorter ticks, longer bakes, or any eligibility outside what ADR 0001 measured.

## 4. Consequences if accepted as recommended

- Three new optional `twin_arm` fields, one new optional metric field, one new optional session
  field (`qualification`), one requested value (`twin_arm.authority: "rollback"`, already named
  in D1), one served field (`proceed_authority`).
- Every eligibility condition the gate cannot observe is an attestation on the session record:
  tick length (checked for spacing), warm-up, tasks per arm, the unanswered-requests metric, and
  the A/A mark. Authority rests on those attestations plus the 30-session screen. That is the
  design ADR 0001 accepted; this ADR makes the attestations explicit and auditable and does not
  make them verified.

## 5. Options for this ADR as a whole

1. **Accept W1–W5 as recommended** (recommended). Smallest surface that states every D1
   condition on the record; all optional, so no caller changes.
2. Accept with changes to named items. Each W is independent; W3 and W4 interact (the mark
   feeds the screen).
3. Do not implement ADR 0001 until the organic-errors study has run. The twin stays advisory.
   ADR 0001 Amendment 1 A3 (proposed) is the argument for this: the `rate` kind's A/A has
   verified routing and counting on a counter-driven service, and D2's 30-session screen is the
   only cover for a service with organic errors.
