# Endpoint table — 2026-10-twin-aa-noresponse (generated 2026-12-27T05:40:12.047Z)

| Endpoint | Registered | Observed | Verdict |
|---|---|---|---|
| N1 false rollback | ≤ 10 of 100 executable; stop at 11 | 0/100 = 0.000 | PASS |
| N2 sample-ratio halts | ≤ 2 of attempted | 0 of 100 | PASS |
| N3 sensitivity count | ≤ 10 | 0 | PASS |
| N4 base rate delivered | median unanswered per tick in [3, 12] per arm | canary 6.10, control 6.10 | PASS |

Attempts 100, executable 100, void 0; fired {}; rollbacks none.
no_response: detector fires 0; unanswered per tick min/median/max canary 6.05/6.10/6.17 control 6.05/6.10/6.18; share of ticks with zero in both arms 0.000/0.000/0.000; ticks with control − canary > 10: 0, canary − control > 10: 0; max rollback e per run 1.00/1.00/1.01.
Strata (report-only): S 0/50, X 0/50. W0 rollbacks 0. 5xx rate detector fires 0. Beyond-margin p99 share 0.000/0.033/0.150; median control p99 ms 75.3/76.4/78.4.
Authority violations 0. V9 void none. V10 void none. V6/V7 evaluated on 100 of 100; flagged none; unassigned inside 85 run(s).
