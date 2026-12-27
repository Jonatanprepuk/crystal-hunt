# Crystal Hunt

Open **crystal-hunt.html** in a browser to play. The file includes Python, the built-in opponents and all artwork. The Guide tab explains the rules with three playable examples (StraightBot, RandomBot and GreedyBot). The Funktioner tab lists the Python API.

## Double steps

Before each round, including round one, there is a 5% chance of a lightning bolt appearing on a free cell. Bolts stay until collected. Picking one up enables an optional second step in each of the next four rounds. Waiting also counts as a round. A new pickup resets the duration to four rounds.

The game calls `make_move(game)` once per round. Return a direction for one step, or two directions together, e.g. `return "right", "down"`. Without a boost only the first direction is used. Each step can collect an item. A blocked move or collision ends movement for that round without undoing any successful step.

Use `game.powerups` for the bolt coordinates (marked `P` on the board). The counters `game.powerup_turns` and `game.opponent_powerup_turns` include the current round. To try it out, use seed 21 on the default board and move right on round one.

## Local development

Use Node 20+ and Python 3.12. Run `npm ci` once, then `npm run dev` and open the URL Vite prints. This also works when the browser blocks sandboxed workers from local files.

Edit the interface in `src/hunt` and the Python editor in `src/editor`. Run `npm test` for the Python tests and `npm run build` to type-check the frontend and regenerate **crystal-hunt.html**. The build overwrites the generated file. Only distribute that file, keeping submissions and results private.

## Architecture

- `engine.py` owns the match. The seeded generator places rotationally paired obstacles and checks connectivity. Starts have clear neighbours. Initial crystals are paired. Future crystal drops are planned every fourth turn before play and skip occupied cells.
- `api.py` creates a fresh perspective for each robot. Coordinates are zero-based, with board access in row-major order. A cached breadth-first search excludes obstacles and the other robot. Unknown or blocked moves stay in place. Each step is evaluated simultaneously using the positions at the start of that step. A contested destination blocks both robots.
- `player.py` runs one robot per interpreter. Each seat receives a separate random seed derived from the match seed and seat. Python's default random generator is reseeded at match start. Bots using time, entropy, unordered collections or custom seeds can still be nondeterministic.
- The web app in `src/hunt` loads Pyodide 0.26.4 from the static build. `browser.py` bridges the same engine via JSON. A match is simulated before playback. Benchmarks use consecutive seeds, keep the first game for playback and show the last five summaries. Individual bot namespaces reset between games in a batch, imported modules may retain state. The local tournament starts fresh runtimes per match.
- Replays contain the version, names, seed, initial state, complete post-turn frames, actions, invalid flags, collisions, pickups, drops and result. Version 2 adds power-ups, boost timers and intermediate positions for double steps. The viewer also reads version 1. Import checks shape, version, ranges and final scores. A replay is data, never executed, and is not proof of authenticity. Keep the original result files. Tournament validation checks one game against GreedyBot.

## Isolation and limits

Web practice is for the student's own code and reviewed examples. A sandboxed iframe with only `allow-scripts` creates a blob worker for each runtime, including a separate rules engine. Its CSP disallows network connections and permits local scripts, blob workers and dynamic evaluation for the interpreter. Assets arrive from the parent. The parent enforces a 1.5 second per-request timeout with a separate 30 second bootstrap timeout. A Python error stops the practice run to show the issue. Browser resource exhaustion, browser differences and interpreter escapes are residual risks. There is no hard browser memory quota. Never open unknown submissions in the editor. Draft code and the robot name persist in localStorage when available. Reset the editor on shared machines.

The external file CLI requires Docker and the local `python:3.12-slim` image. Only `--references` uses ordinary subprocesses, limited to three trusted files under `bots/`. Keep the checkout trusted. Never replace those files with submissions. Docker receives only the individual source via stdin and two read-only runtime modules. Each disposable container runs as UID 65534 with no external network, no added capabilities, no privilege escalation, read-only root, 128 MiB memory and swap total, one CPU, at most eight processes and 64 file descriptors. No host socket or submissions mount is passed. The host limits reply size and elapsed time and validates moves independently. Containers share a kernel. Use a patched, dedicated disposable VM without private files, credentials or other workloads for untrusted entries. Do not rely on this tool as a complete hostile-code sandbox.

On timeout, crash or malformed response, the affected robot keeps its points and stays still for the remainder of that match. The other robot continues. The error appears in the replay and matches.csv. An invalid action only costs the current turn. Investigate infrastructure failures before accepting the standings. For reproducibility record the checkout revision, Docker image ID, configuration and submitted files privately. Do not publish future seeds.

## Preflight

On macOS or Linux with Docker running, from this directory run the following with trusted fixtures first.

```sh
docker pull python:3.12-slim
python3 tournament.py --bots bots --validate --seed 9
python3 tournament.py --bots bots --duel GreedyBot RandomBot --seed 9 --output results/check
```

Expect 30–3 for the default configuration. Compare the replay to seed 9 in the web editor. Check import, playback, download and a deliberate infinite loop on a disposable test machine. If Docker is unavailable, the CLI stops without attempting to run submitted code. A full event with N robots and M games per pair runs N × (N − 1) × M / 2 games and twice as many container launches. Budget time using the preflight.
