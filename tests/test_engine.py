import json
import unittest
from math import inf
from pathlib import Path

from api import Game
from engine import Match, bot_seed, connected
from player import Player


class Rules(unittest.TestCase):
    def setUp(self):
        self.m = Match(42, ["A", "B"], rounds=3)
        self.m.positions = [(0, 0), (2, 0)]
        self.m.obstacles = [(0, 1)]
        self.m.crystals = {(1, 0): 3, (2, 1): 1}

    def test_move_collect_finish_replay(self):
        frame = self.m.step(["right", "down"])
        self.assertEqual(frame["turn"], 1)
        self.assertEqual(frame["scores"], [3, 1])
        self.assertEqual(len(frame["collected"]), 2)
        self.m.step(["down", "stay"])
        self.m.step(["stay", "stay"])
        with self.assertRaises(ValueError):
            self.m.step(["left", "left"])
        replay = json.loads(json.dumps(self.m.replay()))
        self.assertEqual(replay["winner"], 0)
        self.assertEqual(replay["frames"][0]["positions"], [[1, 0], [2, 1]])

    def test_contested_crystal_stays_until_one_robot_changes_course(self):
        for turn in (1, 2):
            frame = self.m.step(["right", "left"])
            self.assertEqual(frame["turn"], turn)
            self.assertTrue(frame["collision"])
            self.assertEqual(frame["invalid"], [False, False])
            self.assertEqual(frame["positions"], [(0, 0), (2, 0)])
            self.assertEqual(frame["scores"], [0, 0])
            self.assertEqual(frame["collected"], [])
            self.assertIn((1, 0, 3), frame["crystals"])
        frame = self.m.step(["right", "down"])
        self.assertFalse(frame["collision"])
        self.assertEqual(frame["scores"], [3, 1])

    def test_swap_and_occupied(self):
        self.m.positions = [(0, 0), (1, 0)]
        self.m.crystals = {}
        for actions in (["right", "left"], ["right", "right"]):
            self.assertEqual(self.m.step(actions)["positions"][0], (0, 0))

    def test_obstacles_boundary_invalid(self):
        for actions in (["down", "up"], [None, []], ["left", "diagonal"]):
            frame = self.m.step(actions)
            self.assertEqual(frame["invalid"], [True, True])
            self.assertEqual(frame["positions"], [(0, 0), (2, 0)])

    def test_paths_and_snapshot(self):
        self.m.obstacles = [(1, 0)]
        self.m.crystals = {(2, 1): 1, (0, 5): 3}
        g = Game(self.m.state(), 0)
        target = g.nearest_crystal()
        self.assertEqual(target, g.get_crystal_at((2, 1)))
        self.assertEqual(g.distance_to(target), 3)
        self.assertEqual(g.nearest_gold().value, 3)
        self.assertEqual(g.crystals_within(4), [target])
        self.assertEqual(g.move_towards(target), "down")
        self.assertEqual(g.position_after_move("right"), (0, 0))
        self.assertEqual(g.distance_to(g.opponent_position), inf)
        g.obstacles.clear()
        g.my_score = 400
        g.board[0][1] = "."
        self.assertEqual(self.m.obstacles, [(1, 0)])
        self.assertEqual(self.m.scores, [0, 0])
        self.m.obstacles.append((0, 1))
        g = Game(self.m.state(), 0)
        self.assertEqual(g.distance_to(target), inf)
        self.assertIsNone(g.nearest_crystal())
        self.assertEqual(g.move_towards(None), "stay")

    def test_generation(self):
        for seed in range(80):
            a, b = [Match(seed, ["A", "B"], 6 + seed % 9) for _ in range(2)]
            self.assertEqual(a.state(), b.state())
            self.assertEqual(a.drops, b.drops)
            cells = {(x, y) for x in range(a.size) for y in range(a.size)}
            self.assertTrue(connected(cells - set(a.obstacles)))
            self.assertFalse(set(a.crystals) & set(a.obstacles + a.positions))
            self.assertNotEqual(bot_seed(seed, 0), bot_seed(seed, 1))
            for _ in range(4):
                a.step(["stay", "stay"])
            self.assertFalse(set(a.crystals) & set(a.obstacles + a.positions))
        self.assertNotEqual(a.initial, Match(0, ["A", "B"]).initial)

    def test_player(self):
        p = Player()
        for code in ["def make_move(", "x = 0", "raise Exception()"]:
            self.assertIn("error", p.request(dict(code=code, seat=0, seed=2)))
        code = "def make_move(game):\n print(game.turn)\n return 0"
        p.request(dict(code=code, seat=0, seed=2))
        self.assertEqual(p.request(self.m.state()), dict(action=None, output="1\n"))
        for path in (Path(__file__).parents[1] / "bots").glob("*.py"):
            p.request(dict(code=path.read_text(), seat=0, seed=2))
            self.assertIn(p.request(self.m.state())["action"], Game(self.m.state(), 0).valid_moves)
