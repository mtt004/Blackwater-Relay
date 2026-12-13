# Porto Lucente • Potato performance

Chrome 159.0.8154.58 ran the offline game on a Core i3-1005G1 with Intel UHD Graphics through Direct3D 11. The viewport was 1366 × 768. Potato used its default 75% population, adaptive resolution and a 1244 × 699 drawing buffer. All six samples used the same game file.

The four moving samples exceeded 30 FPS on average. They covered 2.2 km in 205 seconds of measured gameplay. Frame times occasionally exceeded the 33.3 ms budget, even though the adaptive scale stayed at 100% of Potato's pixel budget.

| Scene | Time | Distance | Average FPS | 95th percentile | 99th percentile | Worst frame |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Corso Lucente on foot, midday | 40 s | 190 m | 59.7 | 19.5 ms | 23.2 ms | 45.1 ms |
| Falco climb, sunset | 65 s | 881 m | 59.3 | 19.7 ms | 24.8 ms | 92.7 ms |
| Riviera run, twilight rain | 55 s | 585 m | 59.7 | 20.0 ms | 23.9 ms | 57.4 ms |
| Motorboat, sunset rain | 45 s | 545 m | 59.8 | 18.8 ms | 20.4 ms | 82.7 ms |

The full benchmark and two additional walking runs total 285 seconds. Two earlier walking scripts ran into obstacles. The first moved for 7.9 seconds, averaging 57.9 FPS with a 116.1 ms worst frame across 40 seconds. The second moved for 5.7 seconds and averaged 53.0 FPS with a 399.8 ms worst frame. The cause of that spike was not isolated. The final script followed the pedestrian lane and moved for 39.8 of 40 seconds. The table uses this last walking run.

## Method and scope

The scripts steer using gameplay inputs in headless Chrome, leaving physics, traffic, police and rendering active. Each segment starts a fresh session. Sampling begins after a two-second warm-up. The driving runs crossed 13 and 9 gates respectively. Neither triggered a chase. Time in menus, travel and boot are excluded. Measurements cover browser animation frames on one machine. They cannot establish a minimum frame rate, performance during a large pursuit or thermal stability over hours.

The original four segments are in `benchmark.json`. The two additional walks are in `walk.json` and `sidewalk.json` respectively. Each contains the HTML SHA-256 digest, graphics renderer, sample durations and frame statistics. The current `npm run benchmark` script uses the final sidewalk path. Run `node benchmark.js --walk` to repeat that path alone.
