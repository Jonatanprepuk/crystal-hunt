import csv
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from report import ranking, export
from sandbox import ROOT, Worker, command
from tournament import play, schedule


class League(unittest.TestCase):
    def test_round_robin(self):
        games = list(schedule(["a", "b", "c"], 42, 4, False))
        self.assertEqual(len(games), 12)
        for i in range(0, len(games), 2):
            pair, seed = games[i]
            self.assertEqual(seed, 42 + (i // 2) % 2)
            self.assertEqual(games[i+1], (pair[::-1], seed))

    def test_ranking_ties_and_reports(self):
        names = ["A", "B", "<C>", "D"]
        games = [dict(blue=a, red=b, blue_score=x, red_score=y)
                 for a, b, x, y in [("A", "B", 3, 3), ("<C>", "D", 1, 0)]]
        rows = ranking(names, games)
        self.assertEqual([r["rank"] for r in rows], [1, 2, 2, 4])
        self.assertEqual([r["points"] for r in rows], [3, 1, 1, 0])
        with tempfile.TemporaryDirectory() as output:
            folder = Path(output)
            export(folder, rows, games)
            self.assertEqual(json.loads((folder / "leaderboard.json").read_text()), rows)
            self.assertIn("&lt;C&gt;", (folder / "report.html").read_text())
            with (folder / "matches.csv").open(encoding="utf-8-sig") as file:
                self.assertEqual(len(list(csv.DictReader(file))), 2)

    def test_docker_boundary(self):
        args = command("abc")
        for flag in ["--read-only", "--network=none", "--memory=128m", "--cap-drop=ALL",
                     "--user=65534:65534", "--pids-limit=8", "--security-opt=no-new-privileges"]:
            self.assertIn(flag, args)
        self.assertEqual(len([s for s in args if s.endswith(",readonly")]), 2)
        with self.assertRaises(ValueError):
            Worker(Path("submissions/GreedyBot.py"), 0, 1, reference=True)

    def test_timeout_and_isolation(self):
        bot = ROOT / "bots" / "RandomBot.py"
        worker = Worker(bot, 0, 1, reference=True)
        try:
            # Only these fixed, author-written fixtures run in the test process tree.
            with self.assertRaises(TimeoutError):
                worker.exchange(dict(code="while True: pass", seat=0, seed=1), timeout=.08)
        finally:
            worker.close()
        self.assertIsNotNone(worker.proc.returncode)
        game = play([bot, ROOT / "bots" / "GreedyBot.py"], 42, reference=True)
        self.assertEqual(game["errors"], [None, None])
        self.assertEqual(game["winner"], 1)
        self.assertEqual(game, play([bot, ROOT / "bots" / "GreedyBot.py"], 42, reference=True))

    def test_failure_does_not_end_match(self):
        with patch("tournament.Worker") as worker:
            worker.side_effect = [TimeoutError("timeout"), worker.return_value]
            worker.return_value.exchange.return_value = "stay"
            game = play([Path("a.py"), Path("b.py")], 1)
            self.assertEqual(len(game["frames"]), 50)
            self.assertIn("timeout", game["errors"][0])
            self.assertEqual(game["frames"][-1]["actions"], ["stay", "stay"])
