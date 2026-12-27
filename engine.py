"""Deterministic, renderer-independent Crystal Hunt rules and replay data."""
import hashlib
import random

from api import Game, MOVES, normalize_action

VERSION = 2
POWERUP_CHANCE = 0.05
POWERUP_DURATION = 4


def bot_seed(seed, seat):
    return int.from_bytes(hashlib.sha256(f"bot/{seed}/{seat}".encode()).digest(), "big")


def connected(free):
    seen = {next(iter(free))}
    todo = list(seen)
    while todo:
        x, y = todo.pop()
        for dx, dy in MOVES.values():
            p = x + dx, y + dy
            if p in free and p not in seen:
                seen.add(p)
                todo.append(p)
    return seen == free


class Match:
    def __init__(self, seed, names, size=10, rounds=50):
        if not (6 <= size <= 30 and 1 <= rounds <= 500):
            raise ValueError("Expected board size 6–30 and 1–500 rounds")
        self.seed, self.names = seed, names
        self.size, self.rounds = size, rounds
        self.positions = [(1, 1), (size - 2, size - 2)]
        self.scores = [0, 0]
        self.frames = []
        self.crystals = {}
        rng = random.Random(seed)
        cells = [(x, y) for y in range(size) for x in range(size)]
        free = set(cells)
        pairs = [(p, (size - 1 - p[0], size - 1 - p[1])) for p in cells]
        pairs = [(a, b) for a, b in pairs if a < b and a not in self.positions]
        rng.shuffle(pairs)
        for a, b in pairs:
            if len(cells) - len(free) >= size:
                break
            if any(abs(a[0]-x) + abs(a[1]-y) <= 1 for x, y in self.positions):
                continue
            candidate = free - {a, b}
            if connected(candidate):
                free = candidate
        self.obstacles = sorted(set(cells) - free)
        pairs = [(a, b) for a, b in pairs if a in free]
        rng.shuffle(pairs)
        for i, pair in enumerate(pairs[:max(3, size * 3 // 5)]):
            for p in pair:
                self.crystals[p] = 3 if i == 0 else 1
        # Plan events independently of either bot. Occupied cells skip the drop.
        self.drops = {}
        for turn in range(4, rounds, 4):
            value = 3 if rng.random() < 0.18 else 1
            self.drops[turn] = [(*p, value) for p in rng.choice(pairs)]
        # Separate random streams keep spawn rounds independent of bot choices
        # and preserve the original board and crystal schedule for each seed.
        chance = random.Random(f"powerup-round/{seed}")
        self.powerup_rounds = {t for t in range(1, rounds + 1) if chance.random() < POWERUP_CHANCE}
        self.powerups = []
        self.powerup_turns = [0, 0]
        self._spawn_powerup(1)
        self.initial = self.state()

    def _spawn_powerup(self, turn):
        if turn not in self.powerup_rounds:
            return
        occupied = set(self.obstacles + self.positions + self.powerups) | self.crystals.keys()
        free = [(x, y) for y in range(self.size) for x in range(self.size) if (x, y) not in occupied]
        if free:
            self.powerups.append(random.Random(f"powerup-cell/{self.seed}/{turn}").choice(free))

    def state(self):
        return dict(size=self.size, rounds=self.rounds, turn=len(self.frames),
                    positions=self.positions.copy(), scores=self.scores.copy(),
                    obstacles=self.obstacles.copy(), powerups=self.powerups.copy(),
                    powerup_turns=self.powerup_turns.copy(),
                    crystals=[(*p, v) for p, v in self.crystals.items()])

    def _resolve(self, moves, invalid, collected):
        """Both robots choose from the same snapshot for this single step."""
        state = self.state()
        targets = self.positions.copy()
        for i, move in enumerate(moves):
            game = Game(state, i)
            if not game.is_valid_move(move):
                invalid[i] = True
            else:
                targets[i] = game.position_after_move(move)
        if targets[0] == targets[1]:
            return True

        self.positions = targets
        for i, pos in enumerate(targets):
            if pos in self.crystals:
                value = self.crystals.pop(pos)
                self.scores[i] += value
                collected.append((*pos, value))
            if pos in self.powerups:
                self.powerups.remove(pos)
                self.powerup_turns[i] = POWERUP_DURATION
        return False

    def step(self, actions):
        turn = len(self.frames) + 1
        if turn > self.rounds:
            raise ValueError("Match already finished")
        if len(actions) != 2:
            raise ValueError("Expected one action per robot")
        plans = [normalize_action(a) for a in actions]
        invalid = [a is None for a in plans]
        first = [a[0] if isinstance(a, list) else a or "stay" for a in plans]
        # Only a boost held at the start can grant a second step this round.
        second = [a[1] if isinstance(a, list) and self.powerup_turns[i] else "stay"
                  for i, a in enumerate(plans)]
        self.powerup_turns = [max(0, n - 1) for n in self.powerup_turns]
        collected, spawned = [], []
        collision = self._resolve(first, invalid, collected)
        via = None
        if not collision:
            second = ["stay" if invalid[i] else move for i, move in enumerate(second)]
            if second != ["stay", "stay"]:
                via = self.positions.copy()
                collision = self._resolve(second, invalid, collected)

        for x, y, value in self.drops.get(turn, []):
            pos = (x, y)
            if pos not in self.positions and pos not in self.crystals and pos not in self.powerups:
                self.crystals[pos] = value
                spawned.append((x, y, value))
        self._spawn_powerup(turn + 1)
        frame = dict(self.state(), turn=turn, actions=[a or "stay" for a in plans],
                     invalid=invalid, collision=collision, collected=collected, spawned=spawned)
        if via is not None:
            frame["via"] = via
        self.frames.append(frame)
        return frame

    def replay(self):
        a, b = self.scores
        return dict(version=VERSION, seed=self.seed, names=self.names, initial=self.initial,
                    frames=self.frames, scores=self.scores.copy(),
                    winner=None if a == b else int(b > a))
