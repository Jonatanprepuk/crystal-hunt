import json
import unittest
from unittest.mock import patch

from api import Game
from engine import Match
from player import Player
from sandbox import REFERENCES, ROOT, Worker


class Powerups(unittest.TestCase):
    def setUp(self):
        m = self.m = Match(0, ["A", "B"], rounds=8)
        m.powerup_rounds.clear()
        m.drops.clear()
        m.obstacles = []
        m.crystals = {}
        m.powerups = [(2, 1)]

    def test_pickup_grants_next_four_rounds_only(self):
        m = self.m
        before = m.state()
        self.assertEqual(Game(before, 0).board[1][2], "P")
        double = ("right", "right")
        frame = m.step([double, "stay"])
        self.assertEqual(frame["positions"][0], (2, 1))
        self.assertEqual(frame["powerups"], [])
        self.assertEqual(frame["scores"], [0, 0])
        self.assertEqual(before["powerups"], [(2, 1)])
        for move, expected, remaining in [
            ("right", (3, 1), 3),
            ("stay", (3, 1), 2),
            (("down", "left"), (2, 2), 1),
            (double, (4, 2), 0),
            (double, (5, 2), 0)
        ]:
            frame = m.step([move, "stay"])
            self.assertEqual(frame["positions"][0], expected)
            self.assertEqual(frame["powerup_turns"], [remaining, 0])
            self.assertEqual(Game(frame, 0).powerup_turns, remaining)
            self.assertEqual(Game(frame, 1).opponent_powerup_turns, remaining)
        self.assertEqual(m.frames[0]["powerup_turns"], [4, 0])

    def test_second_pickup_refreshes_and_does_not_stack(self):
        m = self.m
        m.powerups.append((3, 2))
        m.step(["right", "stay"])
        frame = m.step([["right", "down"], "stay"])
        self.assertEqual(frame["powerup_turns"], [4, 0])
        self.assertEqual(frame["powerups"], [])
        self.assertEqual(frame["via"][0], (3, 1))

    def test_no_jumps_or_lost_pickups(self):
        m = self.m
        m.powerups = []
        m.powerup_turns = [4, 0]
        m.obstacles = [(2, 1)]
        m.crystals = {(1, 2): 3, (2, 2): 3}
        frame = m.step([["right", "down"], "stay"])
        self.assertTrue(frame["invalid"][0])
        self.assertEqual(frame["positions"][0], (1, 1))
        frame = m.step([["down", "right"], "stay"])
        self.assertEqual(frame["scores"], [6, 0])
        self.assertEqual(frame["collected"], [(1, 2, 3), (2, 2, 3)])
        frame = m.step([["left", "bad"], "stay"])
        self.assertTrue(frame["invalid"][0])
        self.assertEqual(frame["positions"][0], (2, 2))
        frame = m.step([["right", "up"], "stay"])
        self.assertEqual(frame["positions"][0], (3, 1))

    def test_blocked_second_step_preserves_first(self):
        self.m.step(["right", "stay"])
        self.m.obstacles = [(4, 1)]
        self.m.crystals = {(3, 1): 1}
        frame = self.m.step([["right", "right"], "stay"])
        self.assertEqual(frame["positions"][0], (3, 1))
        self.assertEqual(frame["scores"], [1, 0])
        self.assertEqual(frame["invalid"], [True, False])

    def test_contested_powerup_and_collisions_on_either_step(self):
        m = self.m
        m.positions = [(1, 1), (3, 1)]
        m.powerup_turns = [4, 4]
        frame = m.step([("right", "down"), ("left", "up")])
        self.assertTrue(frame["collision"])
        self.assertNotIn("via", frame)
        self.assertEqual(frame["positions"], [(1, 1), (3, 1)])
        self.assertEqual(frame["powerups"], [(2, 1)])
        m.positions = [(0, 1), (4, 1)]
        frame = m.step([("right", "right"), ("left", "left")])
        self.assertTrue(frame["collision"])
        self.assertEqual(frame["via"], frame["positions"])
        self.assertEqual(frame["positions"], [(1, 1), (3, 1)])
        self.assertEqual(frame["powerups"], [(2, 1)])
        self.assertEqual(frame["powerup_turns"], [2, 2])

    def test_seed_and_spawn_rules(self):
        self.assertEqual(Match(21, ["A", "B"]).initial["powerups"], [(2, 1)])
        with patch("engine.POWERUP_CHANCE", 1.0):
            m = Match(15, ["A", "B"], rounds=8)
            self.assertEqual(len(m.powerups), 1)
            m.drops[4] = [(*m.powerups[0], 3)]
            for turn in range(1, 9):
                f = m.step(["stay", "stay"])
                self.assertEqual(len(set(f["powerups"])), min(turn+1, 8))
                self.assertFalse(set(f["powerups"]) & (set(m.positions + m.obstacles) | m.crystals.keys()))
        with patch("engine.POWERUP_CHANCE", 0.0):
            self.assertFalse(Match(21, ["A", "B"]).powerup_rounds)

    def test_script_and_worker_protocol(self):
        self.assertEqual(set(REFERENCES), {"StraightBot", "RandomBot", "GreedyBot"})
        player = Player()
        for expression, expected in [('("right", "down")', ["right", "down"]),
                                     ('["up", "left"]', ["up", "left"]),
                                     ('["down", 1]', None), ('["up"] * 3', None)]:
            player.request(dict(code=f"def make_move(game): return {expression}", seat=0, seed=2))
            self.assertEqual(player.request(self.m.state())["action"], expected)
        worker = Worker(ROOT / "bots" / "GreedyBot.py", 0, 2, reference=True)
        try:
            worker.exchange(dict(code='def make_move(game): return "right", "down"', seat=0, seed=2))
            self.assertEqual(worker.exchange(self.m.state()), ["right", "down"])
        finally:
            worker.close()
        self.m.step(["right", "stay"])
        self.m.step([("right", "down"), "stay"])
        replay = json.loads(json.dumps(self.m.replay()))
        self.assertEqual(replay["frames"][1]["via"][0], [3, 1])
