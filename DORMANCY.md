# DORMANCY.md v1

Per-addition activation status for modules that ship as code (types, schemas, helpers) but are NOT wired into the runtime execution path. Dormant modules do not affect production verdicts — their activation requires explicit operator + orchestrator changes documented per entry.

Schema (additive; follow-on evolutions extend without breaking):

- `status` — `'dormant' | 'active'`
- `activation_mechanism` — string; how to un-dormant (what operator / code change flips the status)
- `last_reviewed_ts` — ISO date of the most recent audit of this entry
- `activation_disposition` — `'deferred' | 'current-cycle' | 'conditional'` + clarifying note

Per ARCHITECT-REPLY-53 §R1 (D1a/D1b/D1c) — an internal decision record not included in this public repo; its substance: dormancy status must be tracked per-addition in this file, with a machine-enforceable import ban while dormant. Forbid-import enforcement lives in `test/dormancy-forbid-import.test.ts` — CI fails if `engine/**/*.ts` imports from `advisory/agent/` while this file marks #27 as dormant. (References below to "REPLY-52" cite the internal real-data-validation decision cycle — the run that produced the v8 real-trace substrates recorded in `CHEAT-SHEET.md`; "the consolidated activation slice" is the post-REPLY-52 orchestrator change that wired #25/#26/#27 into the runtime path.)

---

## Addition #25 — VerdictGrouper (L3b verdict grouping)

- status: active
- activation_mechanism: wired in consolidated activation slice (post-REPLY-52 orchestrator surgery)
- last_reviewed_ts: 2026-04-22
- activation_disposition: current-cycle; awaiting the consolidated activation slice once REPLY-52 real-data validation lands enough confidence in upstream verdicts to warrant grouping them.

## Addition #26 — TopologyEnricher (VerdictGroup topology overlay)

- status: active
- activation_mechanism: wired in consolidated activation slice (post-REPLY-52 orchestrator surgery)
- last_reviewed_ts: 2026-04-22
- activation_disposition: current-cycle; stacked behind #25 (TopologyEnricher consumes closed VerdictGroups — no group without #25 active).

## Addition #27 — agent (advisory proposer, `advisory/agent/`)

- status: active
- activation_mechanism: wired in consolidated activation slice (post-REPLY-52 orchestrator surgery)
- last_reviewed_ts: 2026-04-22
- activation_disposition: current-cycle; relocated to `advisory/agent/` per ARCHITECT-REPLY-53 R4 (D4b) — the directory-name signals the post-decision advisory positioning but does not change activation state.

## Addition #28 — profile library (reference workload profiles)

- status: active
- activation_mechanism: post-REPLY-51b v2 dynamic routing landed; compiler consumes `profile_ref` + `customer_override_ref` and emits profile-driven `joint_vector.signals` inventory, family-enable gates, policy_defaults, and audit threading.
- last_reviewed_ts: 2026-04-22
- activation_disposition: current-cycle; the only active entry in this file — serves as the reference pattern for post-activation state (`status: active` + concrete landed-change summary under `activation_mechanism`).

## Plan B — randomized twin (engine ADR 0036, `twin_arm`, gate-http `mode: "twin"`)

- status: dormant
- activation_mechanism: a separate authority ADR after a registered real-service A/A run (engine plan D) shows no arm-level effect at the declared split; that ADR flips `TWIN_ARM_AUTHORITY` in `engine/guarantees.ts` from `'advisory'` and, with it, the twin record's `mode: 'shadow'` in `service/gate-http/_gate-twin.ts` and the `dryRun` entry and conditions in `service/gate-http/argo/twin-analysis-template.yaml`. `test/twin-dormancy.test.ts` fails if the constant leaves `'advisory'` while this entry still says `dormant`, and `test/twin-authority.test.ts` states what advisory means on each surface.
- last_reviewed_ts: 2026-12-27
- activation_disposition: conditional; what is dormant is the twin verdict's AUTHORITY, not its code. The path runs whenever a compiled config declares `twin_arm` (`engine/gates/_health-twin.ts`, which then replaces every other health check) or a session is begun with `mode: "twin"`, and it reports on `HealthResult.twin_arm`, the tick response and `GET /v1/verdict`'s `twin` block. Nothing it produces reaches `rollback[]`, `firing_families`, `alpha_spent`, a `rolled_back` phase or a failing Argo analysis. Engine study 2026-09-twin-null (run-20260926T053339Z) met its ship rule on synthetic arms; the premise (no arm-level effect on any tick under randomized routing) is untested on a real service.
- local_aa_t2: study 2026-09-twin-aa-local (tier T2, two local processes, not T3), studies/twin-aa-local/results/run-20260927T050717Z/REPORT.md: 0/100 false rollbacks at w 0.5 and w 0.1, power 40/40 per fault; ship rule NOT MET on E6 (178 upstream errors in 2 ticks, attributed post-hoc to host sleep); authority unchanged.
- local_aa_t2_run2: same study, Amendment 1 (host held awake, void rule for host suspension), studies/twin-aa-local/results/run-20260927T172045Z/REPORT.md: executable (no Sleep/DarkWake in the power log, longest tick 277.9 ms); 0/100 false rollbacks at w 0.5 and w 0.1, power 40/40 per fault, 0 upstream errors; ship rule MET at T2 only; authority unchanged, T3 still required.
- real_aa_t3: study 2026-10-twin-aa-real, AA cell, 2026-09-29, studies/twin-aa-real/REPORT.md: **E1 FAIL** (12 of 44 executable runs rolled back, 0.2727, stopped by the registered 11-rollback rule), E2 FAIL, E3 PASS. Every rollback is `twin_sign_p99_latency`: fresh Fargate task pairs carry a persistent p99 offset of 0.01–2 ms at a 1 ms p99, and the sign kind scores any persistent direction as worse (engine `detectors/twin-contrast.ts:154-155`, no magnitude). `twin_rate_http_5xx` fired in no run; the sample-ratio guard never fired. Per PREREGISTRATION.md §9 no authority ADR may cite this study. What activation now needs, beyond the list above: a magnitude (minimum effect of interest) in the sign kind or latency expressed as a rate, then a re-registered T3 A/A on a service with a p99 well above placement noise and more than two tasks per arm; the `rate` kind remains the authority candidate, with its real-service power measured at one point (AB-5xx, 2026-09-30: E4 PASS 20/20 on a ×2 fault, the rate detector first in 16 at ticks 25–26).
- real_aa_t3_2: study 2026-10-twin-aa-real-2, AA cell, 2026-09-30 to 2026-10-02, studies/twin-aa-real-2/REPORT.md: **E1 PASS** (0 of 100 executable runs rolled back, one-sided 95% upper bound 0.030), E2 PASS, E3 PASS, 0 void, on the re-registered configuration: the p99 `sign` metric with `margin: { relative: 0.10 }` (engine ADR 0037, v0.13.0-pre), a service p99 of about 76 ms, four tasks per arm. Citable under its ship rule as "no gross false-rollback excess ... sign kind with a 10% margin and rate kind ... 60-tick bake, tier T3"; necessary and not sufficient for the authority ADR. Post-hoc: replayed without the margin the same 100 runs give 1 rollback, so the latency scale and task count, not the margin, account for most of the change from the first study (12 of 44). Still open for the ADR: power with the margin (study 2026-10-twin-fault-shapes, registered), the proceed side, generality beyond one synthetic service, the Argo and CodeDeploy paths, and the temporal path's own rollback authority (knowledge WORKLIST C87).
- real_aa_t3_onebox: study 2026-10-twin-aa-onebox, AA cell, 2026-10-03 to 2026-10-05, studies/twin-aa-onebox/REPORT.md: **O1 PASS** (same AZ, 0 of 100) and **O2 PASS** (across AZs, 0 of 100), each with one-sided 95% upper bound 0.030; O3 PASS (0 halts in 200), O4 PASS, 0 void, on the second study's configuration at **one task per arm** (a onebox pair at equal weights). The registered replay without the margin gives 0 of 100 in S and 1 of 100 in X, so at this service's p99 the margin is insurance at onebox size as at four tasks. Sets the input to ADR 0001 D1 item 7 (arm size and placement); the ADR text is not changed by this entry. Not measured: power at one task per arm, a fast service, `no_response`.
- real_aa_t3_noresponse: study 2026-10-twin-aa-noresponse, AA-nr cell, 2026-10-24 to 2026-10-25, studies/twin-aa-noresponse/REPORT.md (analysed 2026-12-27): **N1 PASS** (0 of 100 executable runs rolled back, one-sided 95% upper bound 0.030), N2 PASS (0 halts in 100), N3 PASS, **N4 PASS** (median unanswered requests per tick 6.10 canary, 6.10 control), 0 void, at **one task per arm** with `no_response` declared as a third `rate` metric (threshold 60) and `RESET_FRACTION` 0.005 in every arm. ADR 0001 D1 item 6's metric has the A/A the item requires, under this study's injected base rate. Limits: the base rate is a per-process counter (an evenly spaced fraction of each arm's requests), so the two arms' counts agree by construction and N1 measures routing, counting and the subtraction, not bursty unanswered requests; the registered replay failed its own self-check (it compares the engine's `inconclusive` with the gate's `hold`) and wrote no file, and a post-hoc copy gives 0 of 100 with and without the metric; the gate restart Amendment 1 promised is not on record, and the pinned engine reproduces every stored e-value (18,000 rollback, 6,000 sample-ratio) exactly. Authority unchanged.

## Family A rollback authority on custom signals (`FAMILY_A_ROLLBACK_AUTHORITY`, 2026-09-27)

- status: dormant
- activation_mechanism: per signal, by the operator: a profile's `family_a_rollback_signals` lists an sli_list signal outside the six defaults, accepting the plug-in envelope (`validUnderEstimatedBaseline: false`, engine detectors/validity-envelope.ts at v0.12.1-pre). Globally: an engine envelope that admits the mixture and betting plug-ins under an estimated baseline, after which `FAMILY_A_ROLLBACK_AUTHORITY` in `engine/guarantees.ts` may move to `'any_configured_signal'`.
- last_reviewed_ts: 2026-09-27
- activation_disposition: conditional; what is dormant is the AUTHORITY of a Family A plug-in fire on a signal that is not one of the engine's six defaults, not routed through the valid path (`OrchestrateParams.validPath`) and not listed by the operator. The six defaults hold authority by grandfathering, not on validity grounds: they carry the same plug-in envelope. The detectors still run on it (engine v0.12.1-pre evaluates every sli_list signal). The fire is recorded on `family_A_shadow` with reason_code `advisory_signal_not_rollback_authorized` and `alpha_spent: 0`, in `evidence_outlook`, and in the audit record's `families.A.advisory_fires`; it never reaches `rollback[]` or `firing_families`. Its α is dropped, not reallocated; the Bonferroni split still counts the signal, which is conservative for the authorized ones. The decision is `engine/gates/_health-detectors.ts` `pluginAdvisoryReason` over `familyARollbackAuthorized`. Shipped profiles monitor only default signals and are unaffected. `test/family-a-rollback-authority.test.ts`.
