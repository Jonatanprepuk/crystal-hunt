"""Local Crystal Hunt organiser CLI (Python 3.12, macOS/Linux)."""
import argparse
from itertools import combinations
from pathlib import Path
import secrets
import subprocess

from engine import Match, VERSION, bot_seed
from report import export, ranking, save_json
from sandbox import check_docker, Worker, ROOT, REFERENCES, IMAGE, TIMEOUT

FAILURES = (OSError, ValueError, RecursionError, subprocess.SubprocessError)


def play(paths, seed, size=10, rounds=50, reference=False):
    match = Match(seed, [p.stem for p in paths], size, rounds)
    workers = [None, None]
    errors = [None, None]
    try:
        for i, path in enumerate(paths):
            try:
                workers[i] = Worker(path, i, bot_seed(seed, i), reference)
            except FAILURES as exc:
                errors[i] = f"Start: {exc}"
        for turn in range(rounds):
            state = match.state()
            actions = ["stay", "stay"]
            for i, worker in enumerate(workers):
                if worker is not None and not errors[i]:
                    try:
                        actions[i] = worker.exchange(state)
                    except FAILURES as exc:
                        errors[i] = f"Round {turn+1}: {exc}"
                        worker.close()
                        workers[i] = None
            match.step(actions)
    finally:
        for worker in workers:
            if worker is not None:
                worker.close()
    return dict(match.replay(), errors=errors)


def schedule(paths, seed, count, duel):
    if duel:
        yield paths, seed
        return
    for pair in combinations(paths, 2):
        for i in range(count // 2):
            yield pair, seed + i
            yield pair[::-1], seed + i


def validate(paths, options):
    failed = False
    for path in paths:
        result = play([path, ROOT / "bots" / "GreedyBot.py"], options.seed,
                      options.board_size, options.rounds, options.references)
        invalid = [f["turn"] for f in result["frames"] if f["invalid"][0]]
        issue = next((e for e in result["errors"] if e), None)
        if invalid and not issue:
            issue = f"Invalid or blocked move, round {invalid[0]}"
        print(f"{path.name!r}: {issue or 'OK'}")
        failed |= bool(issue)
    return int(failed)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group()
    source.add_argument("--bots", type=Path, default=ROOT / "submissions")
    source.add_argument("--references", action="store_true", help="Only the three bundled bots, without Docker")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--validate", action="store_true")
    mode.add_argument("--duel", nargs=2, metavar=("BLUE", "RED"), help="One game using file stems")
    parser.add_argument("--matches-per-pair", type=int, default=20)
    parser.add_argument("--seed", type=int, default=secrets.randbits(48))
    parser.add_argument("--board-size", type=int, default=10)
    parser.add_argument("--rounds", type=int, default=50)
    parser.add_argument("--output", type=Path, default=ROOT / "results")
    opt = parser.parse_args()
    if not 0 <= opt.seed < 2**52 or not 6 <= opt.board_size <= 30 or not 1 <= opt.rounds <= 500:
        parser.error("Use a nonnegative seed below 2^52, size 6–30, rounds 1–500")
    if opt.matches_per_pair < 2 or opt.matches_per_pair % 2:
        parser.error("Use an even number of matches per pair, at least 2")
    paths = ([ROOT / "bots" / (name + ".py") for name in REFERENCES] if opt.references
             else sorted(opt.bots.glob("*.py")))
    if not paths or (len(paths) < 2 and not opt.validate):
        parser.error("No submissions found or too few bots for a match")
    if opt.duel:
        by_name = {p.stem: p for p in paths}
        if len(set(opt.duel)) < 2 or not all(n in by_name for n in opt.duel):
            parser.error("Choose two distinct robot names without .py")
        paths = [by_name[n] for n in opt.duel]
    if not opt.references:
        check_docker()
    if opt.validate:
        return validate(paths, opt)
    output = opt.output
    if output.exists() and any(output.iterdir()):
        parser.error("Output directory is not empty. Choose a new --output folder.")
    (output / "replays").mkdir(parents=True, exist_ok=True)
    names = [p.stem for p in paths]
    save_json(output / "tournament_config.json", dict(
        version=VERSION, seed=opt.seed, board_size=opt.board_size, rounds=opt.rounds,
        robots=names, matches_per_pair=1 if opt.duel else opt.matches_per_pair,
        timeout_seconds=TIMEOUT, runtime="bundled" if opt.references else IMAGE))
    matches = []
    for i, (pair, seed) in enumerate(schedule(paths, opt.seed, opt.matches_per_pair, opt.duel)):
        replay = play(pair, seed, opt.board_size, opt.rounds, opt.references)
        filename = f"replays/{i+1:05d}.json"
        save_json(output / filename, replay)
        a, b = replay["names"]
        x, y = replay["scores"]
        errors = replay["errors"]
        if any(errors):
            print(f"{filename} {a!r} vs {b!r}: {errors!r}")
        matches.append(dict(blue=a, red=b, seed=seed, blue_score=x, red_score=y,
                            blue_error=errors[0], red_error=errors[1], replay=filename))
    export(output, ranking(names, matches), matches)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
