# DeploySignal

> **Repo status:** active development happens in a private working repository
> (`deploysignal-private`); this public repo is the published snapshot and may lag it.

DeploySignal is a reference implementation of a statistical deploy gate. It answers one operational question: given a new deploy and live telemetry, proceed, extend or roll back. This README reports what the repo's own studies measured, and it starts with the limits.

## Limits, first

- **One synthetic service.** Every real-service run of the twin path used one synthetic HTTP service behind an AWS load balancer, in one region with two availability zones, under a seeded load generator. No study ran against a production service ([`studies/twin-aa-onebox/REPORT.md`](studies/twin-aa-onebox/REPORT.md), "Not established").
- **The service's errors come from a counter.** It returns a 503, or drops the connection, on an evenly spaced fraction of each process's requests ([`studies/twin-aa-real/infra/service/server.mjs:3-5,43-44`](studies/twin-aa-real/infra/service/server.mjs)). The two arms' error rates agree to four decimals (26,304 of 5,259,682 requests, [`studies/twin-aa-real/REPORT.md:70-72`](studies/twin-aa-real/REPORT.md)). The twin's zero false rollbacks on error counts verify routing and counting. They do not test whether organic, bursty errors leave two arms exchangeable.
- **No proceed verdict has been tested on a real service.** Every real run set `alpha_proceed` to 1e-12, so none could end `proceed` ([ADR 0001](decisions/0001-twin-rollback-authority.md) D3).
- **No outside review.** For the twin studies, the session that designed each one also ran and analysed it, for the project's owner, and no one outside that loop reviewed the registrations or the runs (ADR 0001, "Author and conflict of interest"). A Claude session wrote this README under the same condition.
- **The twin's verdict is advisory in code.** ADR 0001 grants it rollback authority for eligible sessions; the implementation is not merged (`TWIN_ARM_AUTHORITY`, [`engine/guarantees.ts:201`](engine/guarantees.ts)).

## What it is

The repo holds two gate paths. They share their arithmetic (e-processes, bounded by Ville's inequality) and differ in where the null hypothesis comes from.

**The randomized twin** ([`engine/gates/_health-twin.ts`](engine/gates/_health-twin.ts), [`service/gate-http/_gate-twin.ts`](service/gate-http/_gate-twin.ts)). The canary runs beside an equal-sized control arm on the old version, on the same ticks, under randomized per-request routing. A `rate` metric compares the canary's share of bad events with its traffic share. A `sign` metric asks whether the canary's tick value is worse than the control's, by more than a margin when one is declared. Each metric is a betting e-process from engine `v0.13.0-pre`. A rollback needs one metric's wealth to reach n/α for n metrics, and a sample-ratio guard halts a session whose traffic split drifts. The routing produces the null (the arms are exchangeable); nothing is estimated from history.

**The temporal path** ([`engine/gates/health.ts`](engine/gates/health.ts)). Five detector families (A–E) compare live telemetry with a baseline compiled from the service's own history by [`tools/calibrate.ts`](tools/calibrate.ts).

Around both sit the policy gates, an audit record per evaluation ([`audit/SCHEMA.md`](audit/SCHEMA.md)), a gate HTTP service with durable sessions ([`service/`](service/)), an Argo Rollouts analysis template and a CodeDeploy hook.

## Where the null comes from

| Null | Path | Result on real telemetry | Source |
|---|---|---|---|
| Estimated from the service's history | Families A, C, D | Healthy units, windows or sessions rolled back: 40 of 44 (Family A) and 42 of 44 (A + C) on GPU node telemetry; 13 of 87 on an LLM request stream; 0 of 100 on a steady HTTP service [1] | [`studies/gwdg-gate/REPORT.md`](studies/gwdg-gate/REPORT.md), [`studies/burstgpt-gate/REPORT.md`](studies/burstgpt-gate/REPORT.md), [`studies/temporal-null-real/REPORT.md`](studies/temporal-null-real/REPORT.md) |
| Designed by randomization | The twin | Identical deployments rolled back: 12 of 44 without a latency margin on a 1 ms service; 0 of 100, 0 of 100, 0 of 100 and 0 of 100 with a 10% margin on a 76 ms service [2]. Faults rolled back: 20 of 20 on ×2 errors, on ×1.5 errors and on +30% p99; 0 of 20 on dropped connections, then 20 of 20 once a metric counted unanswered requests | [`studies/twin-aa-real`](studies/twin-aa-real/REPORT.md), [`twin-aa-real-2`](studies/twin-aa-real-2/REPORT.md), [`twin-aa-onebox`](studies/twin-aa-onebox/REPORT.md), [`twin-aa-noresponse`](studies/twin-aa-noresponse/REPORT.md), [`twin-fault-shapes`](studies/twin-fault-shapes/REPORT.md); ADR 0001 §2, §5 |
| Declared (a ceiling on an identity) | The invariant kind, engine `v0.14.0-pre`; this repo pins `v0.13.0-pre` and does not consume it | None. Synthetic only | deploysignal-engine `decisions/0038-designed-null-kinds.md` |

[1] The registered bar was a rate of 0.05 in the first two studies and at most 1 of 100 in the third. The third ran Family A at bootstrap thresholds below Ville's, so its 0 of 100 stands a fortiori ([`decisions/0002-self-calibration-ACCEPTANCE.md`](decisions/0002-self-calibration-ACCEPTANCE.md), "A confound found on the way").

[2] The four passing cells: four tasks per arm; one task per arm in one availability zone; one task per arm across two; one task per arm with an unanswered-requests metric declared. Each carries a one-sided 95% upper bound of 0.030. Replayed without the margin, the same runs give 1 rollback in the first 100 and 1 in the next 200, so the move from a 1 ms to a 76 ms p99 accounts for most of the change from 12 of 44 (the `twin-aa-real-2` and `twin-aa-onebox` reports). See the first two limits above for what the error-count half of these results covers.

Both rows use the same class of test. Ville's inequality bounds false alarms under the null the e-process is built on. The first row's null, that a service's past describes its present, failed on two of three real substrates. The second row's null held in every cell run at a 76 ms p99 with a 10% margin, on the one service tested.

## What holds rollback authority today

| Source | Authority | Where it is set |
|---|---|---|
| Policy gates: security, artifact, provenance, contract (toolchain extends) | Rollback | `POLICY_GATE_IDS`, [`engine/guarantees.ts:221`](engine/guarantees.ts) |
| Policy, approval, state, fail-fast and sample-ratio short-circuits | Rollback | [`engine/_guarantees-temporal.ts:25-28`](engine/_guarantees-temporal.ts) |
| The randomized twin | Advisory | `TWIN_ARM_AUTHORITY`, [`engine/guarantees.ts:201`](engine/guarantees.ts) |
| Families A, C, D | Advisory | `TEMPORAL_PATH_AUTHORITY`, [`engine/_guarantees-temporal.ts:34`](engine/_guarantees-temporal.ts) |
| Family E | Advisory | `FAMILY_E_ADVISORY`, [`engine/guarantees.ts:105`](engine/guarantees.ts) |
| Family B | Hold only beside a compiled statistical family; rollback with no compiled config or a B-only config | `FAMILY_B_AUTHORITY`, [`engine/guarantees.ts:217`](engine/guarantees.ts) |

A config or session that declares `twin_arm` runs the twin path alone: no family, no rule table and no policy gate ([`engine/gates/health.ts:88-91`](engine/gates/health.ts)). ADR 0001 D4 adds the policy gates to twin sessions when it is implemented. [`DORMANCY.md`](DORMANCY.md) records what each advisory path needs before its authority changes.

## What the twin costs

- **A second arm.** Equal size, equal weight, randomized per-request routing. At a 10% canary split the engine's synthetic null study measured a false-rollback rate of 0.755, and the engine refuses a `rate` metric at that split unless a flag is set ([`engine/gates/_health-twin.ts:10-12`](engine/gates/_health-twin.ts)).
- **Ticks, and traffic does not buy them back.** A metric's wealth grows by at most a factor of 1.5 per tick, because the bet is capped at half the wealth (engine `detectors/_paired-bet.ts`, `PAIRED_BET_MAX_FRACTION`). The first bet is zero, so a canary that is worse on every tick needs 11 ticks to roll back with two metrics (threshold 40) and 12 with three (threshold 60); a `rate` metric can save one tick when the canary's share of traffic runs under half. The fault study's fastest cells match: tick 11 in every run for +30% p99 (two metrics), ticks 11–12 for dropped connections with the third metric ([`studies/twin-fault-shapes/REPORT.md:21,24`](studies/twin-fault-shapes/REPORT.md)). At threshold 40 a ×1.5 regression in error odds needs about 39 ticks at any request volume and a ×2 regression about 24; the study measured median ticks 40 and 25. Inside the 60-tick bake ADR 0001 allows, a regression below about ×1.29 (two metrics) or ×1.33 (three) has a planned rollback tick beyond the cap at any traffic. ADR 0001 Amendment 1 states these figures; the functions that compute them, `rollbackTickFloor` and `ticksToDetectLimit`, are in deploysignal-engine PR #120 and in no released engine version.
- **A metric for requests nobody answered.** A canary that dropped 0.5% of its connections rolled back in 0 of 20 runs on target 5xx and p99. It rolled back in 20 of 20 once a metric counted requests the load balancer received and no target answered (ADR 0001 §5, `AB-reset` and `AB-reset-nr`).
- **A latency scale above host noise, and a margin.** Without a margin the `sign` kind rolled back 12 of 44 identical deployments on a service with a 1 ms p99, where sub-millisecond offsets between hosts decide the sign. ADR 0001 makes an unmargined `sign` metric ineligible (D1 item 2).
- **The measured envelope.** 60-second ticks, at most 60 scored ticks, a 15-tick warm-up. Nothing outside it has an A/A (ADR 0001 D1 item 3).

## The temporal path as it stands

Families A, C and D run on every tick, and a fire is reported as advisory: `advisory_families` on the fused verdict, `advisory_fires` in the audit record and on the gate's responses. An advisory fire rolls nothing back and spends no α (C87, 2026-10-02; `test/c87-temporal-path-advisory.test.ts` states the contract). The first row of the table above is the reason.

A fire says that a signal has left the envelope the compiled baseline predicts. It does not say the deploy caused it. Beside each fire the gate serves `self_calibration` ([ADR 0002](decisions/0002-self-calibration.md), [`tools/self-calibrate.ts`](tools/self-calibrate.ts)): how many sessions of the service's own healthy history that family fired in when replayed after the calibration span, with an exact 95% upper bound. Read the fire against that number.

Statements elsewhere in these docs about an α budget describe how the detectors are built. Since C87 that budget drives no verdict.

## Quick start

```bash
npm ci
npm test           # runs the full suite (see the CHEAT-SHEET.md status line for the live suite count)
npm run build      # tsc compile
```

To rebuild the demo bundle and demos:
```bash
node tools/build-canned-demos.js   # regenerate canned demo JSONs
node tools/build-demo.js           # regenerate demos/demo.html
```

To open the interactive demo locally: open `demos/demo.html` in a browser.

## Where to read next

- **[`decisions/0001-twin-rollback-authority.md`](decisions/0001-twin-rollback-authority.md)**: what the twin studies measured and the conditions under which a twin rollback may fail a rollout.
- **[`decisions/0002-self-calibration.md`](decisions/0002-self-calibration.md)**: the number served beside an advisory fire.
- **[`DORMANCY.md`](DORMANCY.md)**: every path that runs without authority, and what would change that.
- **[`studies/`](studies/)**: each study's pre-registration, harness, results and report.
- **[`ARCHITECTURE.md`](ARCHITECTURE.md)**: current implemented architecture.
- **[`NORTH-STAR-ARCHITECTURE.md`](NORTH-STAR-ARCHITECTURE.md)**: the target architecture as drafted 2026-04-16 (long; predates the studies above).
- **[`CHEAT-SHEET.md`](CHEAT-SHEET.md)**: quick-reference card across the system surface.
- **[`FAMILY-INTUITION.html`](FAMILY-INTUITION.html)**: visual walkthrough of the five detector families.
- **[`DETECTOR-MATH-RESEARCH.md`](DETECTOR-MATH-RESEARCH.md)**: the statistical-literature anchors for each detector.
- **[`audit/SCHEMA.md`](audit/SCHEMA.md)**: the audit-record schema (versioned).

## Implementation status at a glance

Docs in this repo mark components with a five-bucket status taxonomy so readers can tell what exists where. The buckets, and the headline components in each:

| Status | Meaning | Currently includes |
|---|---|---|
| **[runtime]** | Implemented in the per-tick engine path or a shipped long-running service, exercised by the test suite | The randomized twin path (`engine/gates/_health-twin.ts`, gate-service `mode: "twin"`; verdict advisory); five detector families (A, C, D, E advisory; B hold-only on a compiled profile); gate cascade + SRM + fail-fast (G3 state gate wired via `StateGateContext`); portfolio/cascade fusion with `verdict_rationale` + scale-honest `evidence_outlook`; audit v2 with fail-loud writer; verdict grouping + advisory fan-out; Anvil suppression; **durable session store + Argo Rollouts Level-1 verdict service** (`service/`, declare-void-and-restart semantics, idempotent tick replay) |
| **[offline-tool]** | Implemented as a repo tool an operator runs manually | Calibration compiler + guarantee-manifest sidecar; **Addition #15 baseline-maintenance lifecycle** (`tools/recalibrate`: candidate state machine, readiness gates, shadow validation, approve/reject, atomic promotion + rollback, timeout + calendar sweeps); regression injection; real-trace ingestion (v8a–c, v9a); shadow-compare CLI; pre-registered comparator-baseline study; demo builders |
| **[stub]** | Typed contract present, implementation inert or deliberately throwing | Anvil chaos-platform adapter network methods; curation pipeline SLICEs 2–3 (D5–D10 throw) |
| **[spec-only]** | Specified in `NORTH-STAR-ARCHITECTURE.md` / `ORCHESTRATION-ADAPTERS.md`, no code | Spinnaker / model-lifecycle / webhook orchestrator adapters (the **Argo Level-1 web-provider service is shipped** — see [runtime]); incident-aware gating; Metric Registry governance |
| **[future]** | Intended production-control-plane work, not fully specified | Multi-instance/distributed control plane (the shipped session store is deliberately single-writer reference-grade); multi-region baseline consistency; automated candidate *production* (window selection → curation → compile remains an upstream operator flow feeding `recalibrate propose`) |

The engine is also published as a separate shared library, [`deploysignal-engine`](https://github.com/johnpatrickwarren-oss/deploysignal-engine), consumed by this repo and by [Tessera](https://github.com/johnpatrickwarren-oss/tessera); a handful of statistical baseline primitives live there rather than here (see that repo's README for its charter).

## Guarantee manifest

Each detector's validity class is generated from code, not hand-maintained as prose. [`engine/guarantees.ts`](engine/guarantees.ts) is a static, per-detector table (validity class, null assumptions, repeated-look policy, α-participation, fallback relationships, literature citation) keyed by every id in `DETECTOR_REGISTRY` (`engine/types/audit.ts`). [`tools/build-guarantee-manifest.ts`](tools/build-guarantee-manifest.ts) joins that table against a compiled config to report which validity class is actually configured — e.g. which cells route Hotelling T² through the classical χ² test vs the Ville-bounded safe-test e-process, or Family E's conformal novelty detector through the classical per-tick p-value test vs the Ville-bounded weighted-e-value wealth process — rather than asserting one guarantee for the whole system.

Every `tools/calibrate.ts` compile emits a `<config-basename>.guarantee-manifest.json` sidecar next to the `CompiledConfig` automatically. To generate one standalone:

```bash
node tools/build-guarantee-manifest.js --config runs/compiled-configs/v7-demos.json \
                                        --out runs/compiled-configs/v7-demos.guarantee-manifest.json
```

The manifest reports `effective_validity` (`fully_ville_bounded` or `mixed`, with the classical share of the α-participating budget and exactly which configured paths carry it), plus `known_limitations` and `fallback_behavior` sourced from [`deploysignal-paper.md`](deploysignal-paper.md) §5 and the compiler/detector fallback code. Because it's derived from the compiled config rather than asserted in prose, it can't silently drift from what a given deploy actually runs.

## Methodology

This codebase was built as a four-role multi-agent project (architect / TPM / implementer / reviewer). The methodology — including the four-anchor pre-merge defense, memorial accretion, pre-emit grilling, and role anchoring across multiple chat instances — is published as a standalone pack:

> **[`johnpatrickwarren-oss/anchor`](https://github.com/johnpatrickwarren-oss/anchor)** — the coordination methodology distilled from this project, with templates and worked-example case study. Independently usable on other software projects.

The local [`anchor/`](anchor/) folder is a pointer to that canonical repo.

Comparator-baseline validation against tuned threshold-gate and canary-vs-control alternatives is pre-registered in [`runs/comparator-baseline/ENDPOINTS.md`](runs/comparator-baseline/ENDPOINTS.md), with the committed registered run at [`runs/comparator-baseline/report-synthetic-v1.json`](runs/comparator-baseline/report-synthetic-v1.json) (see [`METHODOLOGY.md` §5](METHODOLOGY.md#5-empirical-validation-against-comparator-baselines)).

## License

Apache 2.0. See [`LICENSE`](LICENSE) and [`NOTICE`](NOTICE).

## Baseline curation scope and limits

This section concerns the temporal path. The twin compiles no baseline.

DeploySignal's detector calibration assumes baseline traces are operator-curated as healthy. Two defense layers handle sparse outliers in the baseline window:

**Layer 1 — Robust covariance estimation.** Family C (Hotelling T²) uses MCD/MRCD (Minimum Covariance Determinant + regularized variant) with Croux-Haesbroeck consistency correction. Family E (Mahalanobis novelty) shares the cell's robust Σ. Sparse outlier observations get downweighted; thresholds calibrate against the underlying healthy distribution.

**Layer 2 — Per-cell stratification.** Baselines are computed per-cell across `hour × day × workload × tenant × region`. Outage data contained within a single tenant or hour-of-day cell doesn't contaminate other cells' calibrations.

**Gap — Sustained large-scale-event (LSE) contamination.** No automatic outage-period detection in baseline ingestion. If an operator feeds a baseline window containing a multi-day outage, calibrated thresholds will skew (mean shifted, variance inflated); robust statistics break down past ~50% contamination per window. Operators are responsible for upstream curation: feed traces from healthy windows; exclude incident periods via timestamp filtering before ingestion.

This operator-curated-healthy-baseline pattern is consistent with industry standard for deploy-gate analysis tools — Spinnaker Kayenta, Argo Rollouts, Flagger, Harness Continuous Verification, LaunchDarkly Release Guardian, Datadog Watchdog, and Dynatrace Quality Gates all rely on operator-curated healthy traffic as calibration input. The same pattern applies to LLM-observability tools (Fiddler Guardrails, Arize Phoenix, WhyLabs LangKit) for their reference distributions.

**Where the boundary sits today (2026-07-17):** DeploySignal now implements candidate-baseline *governance* — persisted candidates, readiness gates, mandatory shadow validation, operator approve/reject with reason codes, atomic promotion with rollback, timeout default-reject, and a monthly calendar due-check (`tools/recalibrate`). Operator-declared exclusion windows (`exclusion-windows.json`) are a first-class readiness input: a candidate whose source window overlaps a declared incident/maintenance period fails eligibility. What remains upstream and operator-owned is candidate *production*: selecting the telemetry window, curating it as healthy, and running the calibration compiler that `recalibrate propose` consumes. Automated inference of exclusion windows from DeploySignal's own session/verdict records, and an integrated refresh controller that chains window selection → compile → propose over an operator-supplied bundle, are approved follow-on work — not yet shipped.

## Performance

Per-tick gate-evaluation latency on the full 5-family detector portfolio:

| Scenario | Median | p99 | Max | Sample size |
|---|---|---|---|---|
| Healthy path (no fires; full evaluation) | 29.8 μs | 62.8 μs | 0.194 ms | 5,000 ticks |
| Regression path (C+E co-fire at t=11) | 27.8 μs | 60.8 μs | 0.167 ms | 5,000 ticks |

Measured 2026-04-20 on `darwin-arm64` (Apple Silicon), Node.js v25.9, against the `v4-fusion-novelty` compiled config in portfolio fusion topology with all five detector families active. 1,000-tick warm-up before measurement.

Raw measurements: `runs/benchmarks/tick-latency-baseline.json`. Methodology: `tools/benchmark-tick-latency.ts`.

### Per-family complexity

Calibration is heavy at compile time; runtime is arithmetic against precomputed structures (no matrix factorization at runtime; no threshold recalibration at runtime).

| Family | Per-tick cost |
|---|---|
| A — mixture-supermartingale Page-CUSUM + betting e-process | O(p) per signal |
| B — structural patterns | O(1) lookup against compiled thresholds |
| C — Hotelling T² | O(p²) — one Cholesky solve against precomputed Σ⁻¹ |
| C — Sequential MMD with RFF | O(D · p) where D = 256 RFF dimension; ~2,800 flops/tick at p = 11 |
| D — spectral ACF + BOCPD | O(p · log b) where b = buffer size |
| E — weighted-conformal Mahalanobis | O(B) where B = bootstrap sample count |

### Staleness note

The above measurements predate Phase D architectural changes (Q66 mixture-supermartingale Page-CUSUM; Q67 betting e-process for Sequential MMD; Q72 RFF construction). Post-Phase-D projection: median ~35–50 μs, p99 ~100–150 μs — still sub-millisecond, modest increase from the 2026-04-20 baseline. Benchmark refresh tracked as a separate cycle.

For context: a typical LLM token-generation step is 10–100 ms. DeploySignal adds well under 1% overhead on a typical inference-request budget.

## History

**The original design.** DeploySignal began as a five-family detector portfolio under one α budget ([`NORTH-STAR-ARCHITECTURE.md`](NORTH-STAR-ARCHITECTURE.md), drafted 2026-04-16): per-signal mean-shift detectors (Family A), structural rules (B), Hotelling T² and sequential MMD (C), spectral ACF (D) and conformal novelty (E), with thresholds compiled per cell from a healthy-baseline trace. The calibration compiler and the audit substrate from that design are still in use. Until 2026-12 this README presented the portfolio as "Ville-bounded" and as the product.

**What the studies retired.**

- Family E became advisory on 2026-09-02 and Family B hold-only on 2026-09-27 ([`engine/guarantees.ts:92-105,202-217`](engine/guarantees.ts)).
- `gwdg-gate` and `burstgpt-gate` failed their false-rollback bar on real telemetry. C87 made Families A, C and D advisory on 2026-10-02.
- The twin's first real-service A/A failed (12 of 44). Engine ADR 0037 added the margin, the re-registered study passed, and ADR 0001 was accepted on 2026-10-03.

**The paper.** [`deploysignal-paper.md`](deploysignal-paper.md) is a frozen 2026-06-29 snapshot. Its banner lists what it now gets wrong.

### DS-Anvil (2026-06 positioning)

The text below is kept as written. Read "Ville-bounded multi-family portfolio" in it against the sections above: since C87 that portfolio holds no rollback authority.

DeploySignal's verdict substrate also runs the inverse direction: chaos experiments. **Anvil** (Addition #29) is the chaos-verdict packaging — four chaos-platform O0 adapters (Gremlin, Chaos Mesh, AWS FIS, Litmus), an `expected_failure_pattern` contract that lets the operator declare what the injected fault should do, and an `anvil-chaos-experiment@1.0.0` reference profile — that turns the same Ville-bounded multi-family portfolio into a principled chaos-engineering verdict layer. Targets Verica-style buyers who today have weak verdict surfaces on their chaos investment; the chaos-engineering market injects faults well but leaves the pass/fail call to operators eyeballing dashboards.

**The "DS-Anvil" buyer bundle.** Anvil-the-product packages three components: (1) the DeploySignal engine (Ville-bounded portfolio + audit substrate) at the verdict layer; (2) [Tessera](https://github.com/johnpatrickwarren-oss/tessera) at the per-shard observation layer — Tessera is a sibling product that vendors the DS engine and ships per-shard residual semantics + hierarchical e-value combination + e-BH FDR control for cluster scope, which lines up exactly with shard-targeted chaos experiments (pod-kill, latency-injection on rack-N); (3) the chaos-platform adapter family (`engine/o0/anvil/`) that lands in this repo. The Anvil capability lands inside DS as a docs-only positioning addition + typed contracts + adapter stubs; cluster-scope chaos runs consume Tessera's per-shard feed via the existing [`engine/ds-integration/`](https://github.com/johnpatrickwarren-oss/tessera/tree/main/engine/ds-integration) HTTP contract.

See [`engine/o0/anvil/`](engine/o0/anvil/) for the adapter contracts and stubs, and [`profiles/anvil-chaos-experiment.yaml`](profiles/anvil-chaos-experiment.yaml) for the reference profile.

## DS bundle — sibling products

DeploySignal is one product in a multi-product bundle. Within this repo, the canonical engine source is the local [`engine/`](engine/) tree — all code and tests here import it directly. [`deploysignal-engine`](https://github.com/johnpatrickwarren-oss/deploysignal-engine) (`@johnpatrickwarren-oss/deploysignal-engine`) is the extracted, Tessera-evolved npm package that **external** products consume via git-dep; in this repo it is exercised only by the r92 engine-package POC test:

| Repo | Stage | What it does |
|---|---|---|
| [`deploysignal`](https://github.com/johnpatrickwarren-oss/deploysignal) (this repo) | Pre-promotion | Gate-time verdict for the deploy under analysis. Also packages Anvil (Addition #29) inside this repo as a chaos-experiment overlay. |
| [`tessera`](https://github.com/johnpatrickwarren-oss/tessera) | Steady state | Per-shard cluster observation; per-shard residual semantics + e-BH FDR control + topology-aware freeze-hook. |
| [`cairn`](https://github.com/johnpatrickwarren-oss/cairn) | Postmortem | Structured RCA / attribution — ranks candidate cause-events against incident onset. Closes the lifecycle loop. |

The lifecycle-loop frame:

> **DeploySignal catches before promotion. Tessera observes during steady state. Cairn attributes when something escapes both — statistically, not by eyeballing dashboards.**

Strong Verica/Casey adjacency on Cairn: chaos engineering finds weaknesses *before* they cause incidents; Cairn ranks them *after*. Two halves of the same methodology.

## Status

Reference implementation. Not packaged for production deployment as-is — the engine is shipped as runtime-exercised TypeScript modules with a deterministic test substrate; integration with a specific deployment platform (Argo Rollouts, Flagger, custom Kubernetes operators, etc.) is work that wraps this engine. See [`ORCHESTRATION-ADAPTERS.md`](ORCHESTRATION-ADAPTERS.md) for the architectural seam where that integration plugs in.
