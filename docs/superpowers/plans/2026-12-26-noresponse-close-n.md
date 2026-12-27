# Plan N — close study `2026-10-twin-aa-noresponse`

- **Date:** 2026-12-26. **Repo:** deploysignal. **Runs first**, before Plans E, G and F.
- **Why first:** the study's raw results exist only as untracked files in one working tree
  (`studies/twin-aa-noresponse/results/`: 508 files; 200 under `runs/`, the driver logs under
  `operator/`, one CloudTrail export under `evidence/`). `git ls-files` returns none of them and no
  remote branch carries them. The AWS lanes were deleted 2026-11-01 (knowledge `log.md`), so a lost
  working tree means a 100-run study that cannot be re-fetched.
- **Pin:** the analysis manifest records `analysis_repo_head` (`analysis/analyze.mjs`, the `manifest`
  object). Run it at `main` = `b692e2c`, the Amendment 1 commit, before any other plan merges;
  `b692e2c` differs from the run tree `ec066e3` under `studies/twin-aa-noresponse/` by
  `PREREGISTRATION.md` alone (`git diff --stat ec066e3 b692e2c`).
- **Authority:** none moves. N1 with N4 decides whether ADR 0001 D1 item 6's metric has its A/A
  (`PREREGISTRATION.md` §4, §7).
- **Branch:** `study/noresponse-close`. PR against `main`, not merged.
- **Skill:** `run-study`. Read `knowledge/methodology/pages/pre-registration-discipline.md` first.

Raw readout so far, not a result: every `*.summary.json` carries `"verdict": "hold"` in both sessions
(200 of 200 lines, grep 2026-12-26), no `void_reasons` entries. N4 is unverified.

## Task 1 — preserve the evidence

- On `study/noresponse-close` from `b692e2c`: `git add studies/twin-aa-noresponse/results/` and commit
  with a pathspec, message stating "raw results as retrieved 2026-11-01, unanalysed".
- **Before the push, ask John.** The repo is public and `results/evidence/cloudtrail-write-events.json`
  and the driver logs carry AWS account identifiers. The onebox study committed the same kinds of
  file (`git ls-files studies/twin-aa-onebox/results`: 1 evidence, 606 operator, 400 runs), so the
  precedent is to publish; the decision for this study is still his. A local commit already protects
  against an accidental `git clean`; a copy off this laptop needs the push or a backup he names.
- Do not touch `arch-invariants.json` (modified, uncommitted, not this plan's) or the three stale
  untracked files `test/_c64-fixture.js`, `test/_twin-fixture.js`, `test/_twin-http-harness.js`
  (dated 2026-09-29; their `.ts` sources exist). Report both to John; decide nothing.
- Check: `git ls-files studies/twin-aa-noresponse/results | wc -l` prints 508.

## Task 2 — the registered analysis, as registered

- `node studies/twin-aa-noresponse/analysis/analyze.mjs` → `results/run-<UTC>/` (`manifest.json`,
  `endpoints.json`, `runs.json`, `REPORT-TABLE.md`). The script refuses an existing directory.
- `node studies/twin-aa-noresponse/analysis/replay.mjs run-<UTC>` → `replay.json` (as run; without
  `no_response`). It exits 1 when the as-run replay does not reproduce the runs' own verdicts.
- If either script throws on a malformed artifact, stop and report the artifact. Do not patch the
  analysis: a change to a script committed before run 0 is a dated amendment, John's call.
- Commit the `run-<UTC>/` directory with a pathspec.

## Task 3 — REPORT.md and its check

- `studies/twin-aa-noresponse/REPORT.md` in the form of `studies/twin-aa-onebox/REPORT.md`: N1–N4 as
  registered with verdicts, predictions R1–R4 held or not, the replay, what the study establishes and
  what it does not. State the gap between run close (2026-10-25) and the analysis date, and why it
  changes no endpoint (the script and its endpoints were committed before run 0).
- `studies/twin-aa-noresponse/analysis/check_report.mjs` in the form of the onebox study's: every
  number the report quotes is read from `endpoints.json` / `replay.json`.
- If N4 fails, the report says NOT EXECUTABLE for its purpose and N1 is reported, not cited.

## Task 4 — DORMANCY.md, wiki, worklist

- `DORMANCY.md` Plan B: a `real_aa_t3_noresponse` entry beside `real_aa_t3_onebox`.
- Wiki: `stats/pages/twin-aa-noresponse-2026-12-<dd>.md` (type `source`), index line, `log.md` entry,
  WORKLIST C84 row updated from "NOT ANALYSED". Discuss the takeaways with John before writing
  (SCHEMA §7).
- Full suite; report pass / fail / skipped counts.

## Report back

PR URL (`gh pr create`, then `gh pr list` to confirm the number), N1–N4 verdicts, the two findings from
Task 1, and anything not done.

## Execution record (2026-12-27)

Executed from a cloud workspace on a hash-verified copy of the 508 files, not on the laptop (John,
2026-12-26: "you can do everything from here"). Differences from the tasks above:

- **Task 1:** John chose to push. The driver logs are committed with the account id redacted to
  `<acct>` (100 files under `results/operator/runs/`), as the onebox study's are, not "as
  retrieved". The registered analysis ran on the files as retrieved first; on the redacted files it
  writes a byte-identical `endpoints.json` and `runs.json` (REPORT.md §4). One commit carries
  results, analysis output, report and check, not one commit per task.
- **Task 2:** `replay.mjs` exits 1 on all 100 runs and writes nothing: its self-check compares the
  engine's `inconclusive` with the gate's `hold`. John chose a labelled post-hoc copy
  (`analysis/replay-posthoc.mjs` → `replay-posthoc.json`); `replay.mjs` is unchanged.
- **Task 3:** `check_report.mjs` reads `replay-posthoc.json`, and also steps the pinned engine over
  every stored scored tick.
- **Task 4:** the wiki page, index line, `log.md` entry and WORKLIST C84 row are **not written**
  (SCHEMA §7: after discussion with John).
