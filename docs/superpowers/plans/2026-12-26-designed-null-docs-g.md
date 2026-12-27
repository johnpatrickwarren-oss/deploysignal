# Plan G — the docs say what the evidence says: designed nulls, measured limits

- **Date:** 2026-12-26. **Repo:** deploysignal. **After** Plan E merges (C87 edits `README.md`,
  `ARCHITECTURE.md` and `CHEAT-SHEET.md`; branch from the `main` that carries it). Parallel with Plan F.
- **Why:** `README.md` and `ARCHITECTURE.md` on `main` (`b692e2c`) do not contain the word "twin"
  (`grep -ci twin README.md ARCHITECTURE.md` → 0, 0). The README's first paragraph presents a
  "Ville-bounded detector portfolio" as the product. The repo's own studies retired that claim, and the
  path that passed its real-service nulls is absent from both files.
- **Scope:** documentation and one ADR amendment (text, John's decision). No code, no authority change.
- **Branch:** `wt/designed-null-docs`. PR against `main`, not merged.
- **Prose:** `~/concord/junction/writing/WRITING-STYLE.md`, the binds-everywhere set. Disclosure
  before the claim. Run `~/concord/knowledge/tools/check-prose.py` on every changed file.
- **No test asserts on the root docs** (grep 2026-12-26: of the four tests that name a `README.md`,
  two mention one in a comment, one checks a README its own tool emits, and
  `test/twin-argo-template.test.ts:75` reads `service/gate-http/README.md`, which is Plan F's file).
  This plan re-baselines nothing.

Rule for every sentence written under this plan: a claim about behaviour cites a file and line; a
number cites a `REPORT.md`, an `endpoints.json` or an ADR section in this repo. The wiki is not public,
so no public doc links to it.

## Task 1 — `README.md`, rebuilt around where the null comes from

Order of the new README. Keep Quick start, Guarantee manifest, Performance, License as they are.

1. **Limits, first.** One synthetic service on AWS, one region, a seeded load generator; the service's
   503s come from a per-process counter (`studies/twin-aa-real/infra/service/server.mjs:4-5,44`), so the
   `rate` kind's A/A has verified routing and counting and not the exchangeability of organic errors;
   no proceed verdict has been tested on a real service (ADR 0001 D3); every study was designed, run
   and analysed by the same sessions for the project's owner, with no outside review (ADR 0001 header).
2. **What it is.** A deploy gate that compares a canary with an equal-sized control arm running the
   old version on the same ticks under randomized routing (`engine/gates/_health-twin.ts`,
   `service/gate-http/_gate-twin.ts`), with engine `v0.13.0-pre`'s `rate` and `sign` kinds.
3. **Where the null comes from** — one table, three rows:

   | Null | Path | Real-telemetry result | Source |
   |---|---|---|---|
   | Estimated from the service's history | Families A, C, D (advisory, C87) | false rollback 40/44 and 42/44 (GPU telemetry), 13/87 (LLM request stream), 0/100 (steady HTTP service) | `studies/gwdg-gate/REPORT.md`, `studies/burstgpt-gate/REPORT.md`, `studies/temporal-null-real/REPORT.md` |
   | Designed by randomization | the twin | A/A 12/44 without a margin on a 1 ms service; 0/100, 0/100, 0/100 with a 10% margin on a 76 ms service; `rate` kind 0/344 pooled; faults 20/20 in four cells, 0/20 on dropped connections until a metric counted unanswered requests | `studies/twin-aa-real`, `twin-aa-real-2`, `twin-aa-onebox`, `twin-fault-shapes` REPORTs; ADR 0001 §2, §5 |
   | Declared (a ceiling on an identity) | the invariant kind (engine `v0.14.0-pre`, not yet consumed here) | none; synthetic only | engine ADR 0038 |

   State the `temporal-null-real` confound in the row's footnote: that run used bootstrap thresholds
   below Ville's (`decisions/0002-self-calibration-ACCEPTANCE.md`, "A confound found on the way").
   Add the `twin-aa-noresponse` row from Plan N's REPORT once it is merged; until then name it as run
   and unanalysed.
4. **What holds rollback authority today** — a table read from the constants, each cell citing its
   line: policy gates (`POLICY_GATE_IDS`); twin (`TWIN_ARM_AUTHORITY`); Families A, C, D
   (`TEMPORAL_PATH_AUTHORITY`); E (`FAMILY_E_ADVISORY`); B (`FAMILY_B_AUTHORITY`). Plan F updates the
   twin row when it merges; write the row so that edit is one cell.
5. **What the twin costs.** The tick floor and the traffic limit from engine Plan H, with the numbers
   its tests assert (no rollback before tick 10 at threshold 40; ×1.5 near tick 39 and ×2 near 24 at
   any traffic; nothing below about ×1.3 inside 60 ticks). The metric set must count unanswered
   requests (`AB-reset` 0/20, `AB-reset-nr` 20/20). Equal arms, randomized per-request routing.
6. **The temporal path as it stands.** Advisory; what a fire means; self-calibration (ADR 0002) as the
   number to read beside a fire.
7. **History.** The five-family portfolio as the 2026-05 design, what each study retired, and
   `deploysignal-paper.md` as a frozen snapshot.

Three passages to correct or move under History, each false after C87:

- The first paragraph and the "Multi-family detector portfolio" / "Anytime-valid α-budget" bullets.
- "DS-Anvil": "turns the same Ville-bounded multi-family portfolio into a principled
  chaos-engineering verdict layer". The portfolio holds no rollback authority.
- The repo-status note about `deploysignal-private`. As fetched on the laptop, `private/main` ends
  2026-07-31 (`2a5f6b36`) and `origin/main` 2026-10-23. Ask John whether the private repo is retired
  before deleting the note.

## Task 2 — `ARCHITECTURE.md`

- New section "The twin path" after "Health gate": `evaluateHealth`'s twin branch
  (`engine/gates/health.ts:88-91`), `_health-twin.ts`, the gate service's `mode: "twin"`
  (`service/gate-http/_gate-twin.ts`), the sources (`service/sources/cloudwatch.ts`, `prometheus.ts`),
  the CodeDeploy hook, the Argo template in `dryRun`.
- "Health gate" and "Fusion and verdicts": every statement that a family "rolls back" becomes what C87
  made true. "Implementation status": the twin row and the authority column.
- `CHEAT-SHEET.md` status line and `NORTH-STAR-ARCHITECTURE.md`: one dated banner each pointing at
  ADR 0001, ADR 0002 and `DORMANCY.md`. No rewrite of the north-star text.

## Task 3 — `deploysignal-paper.md`

A banner above the title: frozen 2026-06-29 snapshot, superseded as a current claim, with the claims it
now gets wrong stated against repo evidence (the α partition and classical members; "Ville-bounded" for
families whose shipped thresholds are bootstrap quantiles or measured to fail; detection figures
characterised on synthetic baselines only; rollback authority). Read
`knowledge/stats/pages/deploysignal-paper-2026-06-29.md` for the verified list; cite the repo, not the
wiki. Leave the body untouched. A link to the post is added when the post is published, not before.

## Task 4 — ADR 0001 amendment (PROPOSED text; John accepts by merging)

A dated section "Amendment 1 — 2026-12-<dd>" at the end of
`decisions/0001-twin-rollback-authority.md`. It changes no decision D1–D5. Three statements:

1. **§5's tick figures are constants of the construction.** Cite engine Plan H's helpers and tests.
   Replace nothing in §5; add that "the planner may size bakes at this traffic" holds for ticks, and
   that traffic above about ten bad events per tick does not shorten a bake.
2. **D1 item 3's 60-tick cap fixes a smallest detectable regression**: an error-odds ratio of about
   1.29 with two metrics and 1.33 with three, at any traffic (values from `ticksToDetectLimit`).
3. **§2's pooled 0/344 is a routing-and-counting result.** The seeded 503s are evenly spaced per
   process, so both arms' rates agree to four decimals (`studies/twin-aa-real/REPORT.md:71-72`,
   26,304 of 5,259,682 requests). D2's
   per-service A/A is the only cover for organic error processes until a registered study on one
   exists (the next registration; its service is John's open decision).

Record as open, without deciding: tick length as the lever for faster rollback (shorter ticks need a
metric source finer than CloudWatch's 60 s and shorten the burst the cap absorbs in wall-clock terms).

## Task 5 — wiki

One `source` page for the 2026-12-26 evaluation session (verdicts, the two measurements, the three
decisions John took: Mac sessions implement; advisory fires count; the write-up is a post), index
lines, `log.md`, WORKLIST rows for Plans N, E, F, G, H and the organic-errors study. Discuss before
writing (SCHEMA §7).

## Report back

PR URL and number, `check-prose.py` output, John's answer on the private-repo note, and anything not
done.

## Execution record (2026-12-27)

Executed from a cloud workspace (John, 2026-12-26: "you can do everything from here"), on a branch
stacked on `c87-advisory-land` (Plan E), before Plan E merged. Differences from the tasks above:

- **Prose check.** `~/concord/junction` was not readable from the session. The rules applied are the
  wiki's distillation (`knowledge/design/pages/writing-style-rules.md`), and the patterns of
  `knowledge/tools/check-prose.py` were run over each changed file against its base: no new finding.
- **Task 1.** The repo-status note about `deploysignal-private` is unchanged (John's answer is open).
  The "Guarantee manifest" section lost one clause that pointed at a removed bullet. The README's
  `twin-aa-noresponse` link resolves once PR #199 (Plan N) is merged.
- **Task 1, item 5.** The floor is stated as measured: tick 11 with two metrics and 12 with three for
  a canary worse on every tick, one tick earlier possible for a `rate` metric. The plan's "no
  rollback before tick 10" is the capped-ticks count, not the earliest tick (the first bet is zero).
- **Task 4.** A fourth statement, A4, records that D1 item 6's A/A has run (Plan N). The planner
  figures were recomputed from engine PR #120's functions on 2026-12-27.
- **Task 5.** The wiki pages are not written (SCHEMA §7).
