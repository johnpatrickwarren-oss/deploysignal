// analysis/check_report.mjs — machine-checks REPORT.md against the run artifacts. Exit 1 on drift.
// Written 2026-12-27 with the report (after the runs); in the form of studies/twin-aa-onebox/analysis/check_report.mjs.
// One check goes beyond reading files: the engine at the installed pin is stepped over every stored scored tick
// body and must reproduce every rollback and sample-ratio e-value the gate served (REPORT.md §3, §4).
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const require = createRequire(import.meta.url);
const gate = require('@johnpatrickwarren-oss/deploysignal-engine/per-shard/twin-gate');
const enginePkg = require('@johnpatrickwarren-oss/deploysignal-engine/package.json');
const HERE = dirname(fileURLToPath(import.meta.url));
const STUDY = join(HERE, '..');
const report = readFileSync(join(STUDY, 'REPORT.md'), 'utf8');
const flat = report.replace(/\s+/g, ' ');
const has = (s) => flat.includes(s);
const dirs = readdirSync(join(STUDY, 'results')).filter((d) => d.startsWith('run-')).sort();
let failed = 0; const check = (n, ok) => { if (!ok) { console.error(`FAIL ${n}`); failed++; } };
check('exactly one analysis dir', dirs.length === 1 && dirs[0] === 'run-20261227T054012Z' && has(dirs[0]));
const R = join(STUDY, 'results', dirs[0]);
const E = JSON.parse(readFileSync(join(R, 'endpoints.json'), 'utf8'));
const runs = JSON.parse(readFileSync(join(R, 'runs.json'), 'utf8'));
const M = JSON.parse(readFileSync(join(R, 'manifest.json'), 'utf8'));
const post = JSON.parse(readFileSync(join(R, 'replay-posthoc.json'), 'utf8'));
const files = readdirSync(join(STUDY, 'results', 'runs'));
const byRun = [...runs].sort((a, b) => a.run - b.run);
const n = (x) => x.toLocaleString('en-US');
check('100 summaries, 100 jsonl, 100 runs, indices 464–563', files.filter((f) => f.endsWith('.summary.json')).length === 100 && files.filter((f) => f.endsWith('.jsonl')).length === 100 && runs.length === 100 && byRun[0].run === 464 && byRun[99].run === 563 && has('indices 464–563'));
check('first arm-ready, last runner exit', runs.map((r) => r.arm_ready).sort()[0] === '2026-10-24T06:50:40Z' && runs.map((r) => r.runner_exit).sort().pop() === '2026-10-25T17:06:44Z' && has('2026-10-24 06:50:40Z') && has('2026-10-25 17:06:44Z'));
check('pin: every run from b692e2c on engine 0.13.0-pre de25786', M.runner_repo_shas.length === 1 && M.runner_repo_shas[0].startsWith('b692e2c') && M.engines.length === 1 && M.engines[0].version === '0.13.0-pre' && M.engines[0].resolved.endsWith('de25786c0a6b15935aa9416b04359f6a3e309106') && has('all 100 run manifests name `b692e2c`'));
check('analysis committed before run 0, ran unmodified at b692e2c', M.committed_before_run_0 === true && M.analysis_tracked_changes.length === 0 && M.analysis_repo_head.startsWith('b692e2c'));
check('the registered replay wrote no file', !existsSync(join(R, 'replay.json')) && has('wrote no `replay.json`'));
// node version and tolerated dirt, from the run manifests
const sums = files.filter((f) => f.endsWith('.summary.json')).map((f) => JSON.parse(readFileSync(join(STUDY, 'results', 'runs', f), 'utf8')));
check('runs on Node v24.21.0, one tolerated dirty path with the empty diff hash', sums.every((s) => s.manifest.node === 'v24.21.0' && s.manifest.tolerated_dirt.length === 1 && s.manifest.tolerated_dirt[0].path === 'tools/calibrate/_calibrate-constants.js' && s.manifest.tolerated_dirt[0].diff_sha256.startsWith('e3b0c442')) && has('Node v24.21.0'));
check('three metrics, threshold 60, the 10% p99 margin', sums.every((s) => s.twin_arm.scored.metrics.length === 3 && s.twin_arm.scored.metrics.find((m) => m.id === 'p99_latency').margin.relative === 0.1 && s.twin_arm.scored.metrics.some((m) => m.id === 'no_response' && m.kind === 'rate')));
// endpoints recomputed from runs.json
const ex = runs.filter((r) => r.executable);
check('N1 recomputed: 0 of 100, upper bound 0.030', ex.length === 100 && ex.filter((r) => r.scored.verdict === 'rollback').length === 0 && E.N1.verdict === 'PASS' && E.N1.rollbacks === 0 && has('**N1: PASS**, 0 of 100') && has('upper bound **0.030**') && Math.abs(1 - Math.pow(0.05, 1 / 100) - 0.0295) < 5e-4);
check('N2 0 of 100', E.N2.verdict === 'PASS' && E.N2.halts === 0 && E.N2.attempted === 100 && has('**N2: PASS** (0 sample-ratio halts in 100 attempts)'));
check('N3 0', E.N3.verdict === 'PASS' && E.N3.count === 0 && has('**N3: PASS** (0)'));
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
check('N4 6.10 / 6.10 recomputed', E.N4.verdict === 'PASS' && med(ex.map((r) => r.mean_no_response.canary)).toFixed(2) === '6.10' && med(ex.map((r) => r.mean_no_response.control)).toFixed(2) === '6.10' && has('**6.10 in the canary arm and 6.10 in the control arm**') && has('| canary 6.10, control 6.10 | **PASS** |'));
check('every run holds 60 ticks; W0 holds 75', runs.every((r) => r.scored.verdict === 'hold' && r.scored.ticks === 60 && r.w0.verdict === 'hold' && r.w0.ticks === 75));
check('no void, no fires, no authority violation, no deploy failure', runs.every((r) => r.void_reasons.length === 0 && r.fired.length === 0 && !r.authority_violation) && E.authority_violations === 0 && E.deploy_failures.length === 0 && E.v9_void_runs.length === 0 && E.v10_void_runs.length === 0 && E.attempts === 100);
check('V9: every run on its lane\'s recorded revision', runs.every((r) => r.task_definitions.length === 1 && r.task_definitions[0] === `twin-aa-l${r.lane}:4`) && JSON.stringify(M.inputs.revisions) === JSON.stringify({ 0: 'twin-aa-l0:4', 1: 'twin-aa-l1:4', 2: 'twin-aa-l2:4', 3: 'twin-aa-l3:4' }));
check('V10: every run in its lane\'s AZs', runs.every((r) => r.baseline_az.length === 1 && r.canary_az.length === 1 && r.baseline_az[0] === E.placement[r.lane].baseline && r.canary_az[0] === E.placement[r.lane].canary));
// per-lane table
for (const [l, st, az, ratio] of [[0, 'S', '1a / 1a', '0.999'], [1, 'S', '1b / 1b', '1.000'], [2, 'X', '1a / 1b', '0.998'], [3, 'X', '1b / 1a', '0.996']]) {
  const e = ex.filter((r) => r.lane === l);
  const got = med(e.map((r) => r.median_p99_s.canary / r.median_p99_s.control)).toFixed(3);
  check(`lane ${l} row`, e.length === 25 && e.every((r) => r.stratum === st) && got === ratio && has(`| ${l} | ${st} | ${az} | 25 | 0 | ${ratio} |`));
}
// V8 scale
const c99 = ex.map((r) => r.median_p99_s.control * 1000).sort((a, b) => a - b);
check('control p99 range', c99[0].toFixed(1) === '75.3' && c99[c99.length - 1].toFixed(1) === '78.4' && med(c99).toFixed(1) === '76.4' && has('75.3–78.4 ms (median 76.4)'));
// CloudTrail evidence
const evidence = JSON.parse(readFileSync(join(STUDY, 'results', 'evidence', 'cloudtrail-write-events.json'), 'utf8'));
const ev = evidence.events.map((e) => ({ ...e, ms: Date.parse(e.t) }));
const run0 = Date.parse('2026-10-24T06:49:51Z');
check('CloudTrail evidence: 1,347 events, window', evidence.count === 1347 && ev.length === 1347 && evidence.start === '2026-10-24T06:30:00Z' && evidence.end === '2026-10-25T17:30:00Z' && has('1,347 write events'));
check('V6/V7 evaluated on 100, flagged none', E.v67.evaluated_runs === 100 && E.v67.flagged_runs.length === 0 && runs.every((r) => r.v67.evaluated && r.v67.events_inside.length === 0));
const user = ev.filter((e) => /:user\//.test(e.identity)).sort((a, b) => a.ms - b.ms);
const hms = (ms) => new Date(ms).toISOString().slice(11, 19);
check('four identities; the laptop user\'s 23 events all before run 0', new Set(ev.map((e) => e.identity.replace(/\/[^/]+$/, ''))).size === 4 && user.length === 23 && hms(user[0].ms) === '06:30:10' && hms(user[22].ms) === '06:49:22' && user.every((e) => e.ms < run0) && has('23 events between 06:30:10Z and 06:49:22Z'));
// no account id anywhere under results/ (the redaction of §4)
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? walk(join(d, x.name)) : [join(d, x.name)]));
const all = walk(join(STUDY, 'results'));
check('no AWS account id under results/', all.every((f) => !/arn:aws:[a-z0-9-]*:[a-z0-9-]*:\d{12}:/.test(readFileSync(f, 'utf8'))));
check('driver logs redacted: 100 files carry <acct>', readdirSync(join(STUDY, 'results', 'operator', 'runs')).filter((f) => f.endsWith('.ndjson') && readFileSync(join(STUDY, 'results', 'operator', 'runs', f), 'utf8').includes('<acct>')).length === 100 && has('100 files under `results/operator/runs/`'));
// lane-less events and the TaskCreated accounting
const unassigned = runs.filter((r) => r.v67.unassigned_inside.length > 0);
check('85 runs with lane-less events, 323 in all, all TaskCreated', unassigned.length === 85 && E.v67.unassigned_inside_runs.length === 85 && runs.reduce((a, r) => a + r.v67.unassigned_inside.length, 0) === 323 && runs.every((r) => r.v67.unassigned_inside.every((e) => e.name === 'TaskCreated')) && has('85 of the 100 runs') && has('323 in all'));
const scales = []; const regBefore = [];
for (const f of readdirSync(join(STUDY, 'results', 'operator', 'runs')).filter((x) => x.endsWith('.ndjson'))) {
  const lane = Number(/-l(\d)-/.exec(f)[1]); let s = null, a = null;
  for (const l of readFileSync(join(STUDY, 'results', 'operator', 'runs', f), 'utf8').split('\n')) {
    if (!l.startsWith('{')) continue; const j = JSON.parse(l);
    if (j.event === 'scale') { s = Date.parse(j.t); scales.push({ lane, ms: s }); }
    if (j.event === 'arm_ready') a = Date.parse(j.t);
  }
  regBefore.push(ev.filter((e) => e.name === 'RegisterTargets' && e.lane === lane && e.ms >= s && e.ms <= a).length);
}
const tc = ev.filter((e) => e.name === 'TaskCreated'); const pre = tc.filter((t) => t.ms < run0);
check('210 TaskCreated = 8 before run 0 + 200 + 2', tc.length === 210 && pre.length === 8 && scales.length === 100 && has('210 `TaskCreated` = 8 before run 0 + 2 × 100 scale-ups + 2 more'));
check('every TaskCreated after run 0 follows a scale by ≤ 120 s', tc.filter((t) => t.ms >= run0).every((t) => scales.some((s) => t.ms >= s.ms && t.ms - s.ms <= 120e3)));
check('exactly two RegisterTargets per run before arm-ready', regBefore.length === 100 && regBefore.every((x) => x === 2));
// traffic, e-values, and the engine reproducing every stored e-value
const cfg = { alphaRollback: 0.05, alphaProceed: 1e-12, alphaSrm: 0.001, canaryWeight: 0.5, maxTicks: 60, metrics: [
  { id: 'http_5xx', kind: 'rate', worse: 'higher', tolerance: 0.2 },
  { id: 'p99_latency', kind: 'sign', worse: 'higher', tolerance: 0.15, margin: { relative: 0.10 } },
  { id: 'no_response', kind: 'rate', worse: 'higher', tolerance: 0.2 }] };
const rate = (o) => ({ canaryEvents: o.canary_events, canaryTotal: o.canary_total, controlEvents: o.control_events, controlTotal: o.control_total });
const tot = { c: 0, k: 0, nrc: 0, nrk: 0, e5c: 0, e5k: 0 }; const mx = { http_5xx: 0, p99_latency: 0, no_response: 0 };
let eCount = 0, srmCount = 0, worst = 0, thresholds = new Set();
for (const r of ex) {
  const lines = readFileSync(join(STUDY, 'results', 'runs', r.file.replace('.summary.json', '.jsonl')), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((l) => l.type === 'window' && l.scored_tick);
  let state = gate.initTwinGate(cfg), decision;
  for (const w of lines) {
    const b = w.body; const o = b.observations;
    tot.c += b.canary_requests; tot.k += b.control_requests; tot.nrc += o.no_response.canary_events; tot.nrk += o.no_response.control_events; tot.e5c += o.http_5xx.canary_events; tot.e5k += o.http_5xx.control_events;
    ({ state, decision } = gate.stepTwinGate(cfg, state, { canaryRequests: b.canary_requests, controlRequests: b.control_requests, observations: { http_5xx: rate(o.http_5xx), p99_latency: o.p99_latency, no_response: rate(o.no_response) } }));
    for (const m of w.scored.metrics) {
      mx[m.id] = Math.max(mx[m.id], m.rollback_e); thresholds.add(m.rollback_threshold); eCount++;
      worst = Math.max(worst, Math.abs(Math.log(decision.metrics.find((x) => x.id === m.id).rollbackE) - Math.log(m.rollback_e)));
    }
    worst = Math.max(worst, Math.abs(Math.log(decision.srmE) - Math.log(w.scored.srm_e))); srmCount++;
  }
}
check('the pinned engine reproduces every stored e-value: 18,000 rollback and 6,000 sample-ratio values, largest log difference 0', enginePkg.version === '0.13.0-pre' && eCount === 18000 && srmCount === 6000 && worst === 0 && has('18,000 and 6,000 values') && has('largest difference of 0 in the log'));
check('thresholds 60', thresholds.size === 1 && thresholds.has(60));
check('pooled unanswered and 5xx counts', has(`${n(tot.nrc)} of ${n(tot.c)} (canary) and ${n(tot.nrk)} of ${n(tot.k)} (control), 0.0050 each`) && has(`pooled target 5xx ${n(tot.e5c)} of ${n(tot.c)} (canary) and ${n(tot.e5k)} of ${n(tot.k)} (control), 0.0050 each`) && [tot.nrc / tot.c, tot.nrk / tot.k, tot.e5c / tot.c, tot.e5k / tot.k].every((x) => x.toFixed(4) === '0.0050'));
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
check('1,221 requests per arm, 6.10 / 6.10 target 5xx', Math.round(mean(ex.map((r) => r.mean_requests.canary))) === 1221 && Math.round(mean(ex.map((r) => r.mean_requests.control))) === 1221 && mean(ex.map((r) => r.mean_5xx.canary)).toFixed(2) === '6.10' && mean(ex.map((r) => r.mean_5xx.control)).toFixed(2) === '6.10' && has('1,221 requests per arm per tick') && has('6.10 / 6.10 target 5xx per tick'));
check('largest e-values quoted', mx.http_5xx.toFixed(2) === '1.02' && mx.p99_latency.toFixed(2) === '2.25' && mx.no_response.toFixed(2) === '1.01' && Math.max(...ex.map((r) => r.final_srm_e)).toFixed(3) === '1.088' && has('1.02 for `http_5xx`, 2.25 for `p99_latency` and 1.01 for `no_response`') && has('1.088, against 1,000'));
// no_response readouts
const nc = ex.map((r) => r.mean_no_response.canary), nk = ex.map((r) => r.mean_no_response.control);
check('no_response readouts', E.report_only.no_response_detector_fires === 0 && `${Math.min(...nc).toFixed(2)}–${Math.max(...nc).toFixed(2)}` === '6.05–6.17' && `${Math.min(...nk).toFixed(2)}–${Math.max(...nk).toFixed(2)}` === '6.05–6.18'
  && Math.max(...ex.map((r) => Math.abs(r.mean_no_response.canary - r.mean_no_response.control))).toFixed(3) === '0.083' && E.report_only.zero_both_share.max === 0 && E.report_only.control_excess_ticks === 0 && E.report_only.canary_excess_ticks === 0
  && has('6.05–6.17 on the canary and 6.05–6.18 on the control') && has('differ by at most 0.083'));
const sm = ex.map((r) => r.p99_canary_worse_share_margin);
check('beyond-margin share 0.000–0.150, median 0.033', Math.min(...sm).toFixed(3) === '0.000' && Math.max(...sm).toFixed(3) === '0.150' && med(sm).toFixed(3) === '0.033' && has('0.000–0.150 (median 0.033)'));
// the post-hoc replay
check('post-hoc replay: 0 and 0 of 100, reproduces the 100 holds, labelled', post.post_hoc === true && post.registered_report_only === false && post.reproduces_as_run === true && post.engine === '0.13.0-pre' && post.runs === 100
  && post.configs.as_run.rollbacks === 0 && post.configs.as_run.mismatches.length === 0 && post.configs.as_run.metrics.length === 3 && post.configs.without_no_response.rollbacks === 0 && post.configs.without_no_response.metrics.length === 2
  && has('`post_hoc: true`') && has('**Post-hoc, not registered**'));
const regSrc = readFileSync(join(HERE, 'replay.mjs'), 'utf8'), postSrc = readFileSync(join(HERE, 'replay-posthoc.mjs'), 'utf8');
check('the registered replay still carries its comparison; the copy maps it', regSrc.includes('x.verdict !== x.as_run') && postSrc.includes('GATE_WORD[x.verdict] !== x.as_run') && postSrc.includes("inconclusive: 'hold'"));
// operator record
const start = readFileSync(join(STUDY, 'results', 'operator', 'START.log'), 'utf8').split('\n');
check('START.log: NORESPONSE_START at b692e2c and no GATE_RESTART after the onebox study\'s', start.some((l) => l.startsWith('NORESPONSE_START 2026-10-24T06:49:51Z operator HEAD b692e2c')) && start.filter((l) => l.startsWith('GATE_RESTART')).pop().startsWith('GATE_RESTART 2026-10-03T00:37:39Z host HEAD aae042d') && has('no `GATE_RESTART` line after the onebox study\'s'));
check('gate_healthz records no commit', sums.every((s) => JSON.stringify(Object.keys(s.gate_healthz).sort()) === JSON.stringify(['fail_policy', 'mode', 'ok', 'service_id'])));
const watch = readFileSync(join(STUDY, 'results', 'operator', 'noresponse-watch.log'), 'utf8').split('\n').filter((l) => /summaries=/.test(l));
check('watcher: 0 rollbacks at every tally; closed 17:10:38Z', watch.length > 0 && watch.every((l) => /rollbacks_exec=0 rollbacks_all=0 halts=0/.test(l)) && readFileSync(join(STUDY, 'results', 'operator', 'noresponse-watch.log'), 'utf8').includes('2026-10-25T17:10:38Z all drivers done') && has('2026-10-25 17:10:38Z'));
for (const s of ['R1 held', 'R2 held', 'R3 held', 'R4 held', 'R5 held on the post-hoc replay', 'The base rate is a counter, not an error process', 'Authority is unchanged']) check(`quotes ${s}`, has(s));
if (failed) { console.error(`${failed} check(s) failed`); process.exit(1); }
console.log(`check_report: all checks passed (${dirs[0]})`);
