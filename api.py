"""Public robot API. This module has no dependency on the match engine."""
from collections import deque
from dataclasses import dataclass
from math import inf

MOVES = {"up": (0, -1), "right": (1, 0), "down": (0, 1),
         "left": (-1, 0), "stay": (0, 0)}


def normalize_action(action):
    """Keep only one direction or a pair of directions across the JSON boundary."""
    if type(action) is str and action in MOVES:
        return action
    if type(action) in (tuple, list) and len(action) == 2:
        if all(type(direction) is str and direction in MOVES for direction in action):
            return list(action)
    return None


@dataclass(frozen=True)
class Crystal:
    position: tuple
    value: int


class Game:
    def __init__(self, state, seat):
        self.width = self.height = state["size"]
        self.turn = state["turn"] + 1
        self.max_turns = state["rounds"]
        self.my_position = tuple(state["positions"][seat])
        self.opponent_position = tuple(state["positions"][1 - seat])
        self.my_score = state["scores"][seat]
        self.opponent_score = state["scores"][1 - seat]
        self.powerups = [tuple(p) for p in state.get("powerups", [])]
        self.powerup_turns = state.get("powerup_turns", [0, 0])[seat]
        self.opponent_powerup_turns = state.get("powerup_turns", [0, 0])[1 - seat]
        self.obstacles = [tuple(p) for p in state["obstacles"]]
        self.crystals = [Crystal((x, y), v) for x, y, v in state["crystals"]]
        self.board = [["." for _ in range(self.width)] for _ in range(self.height)]
        for (x, y), symbol in [
            *((p, "P") for p in self.powerups),
            *((p, "#") for p in self.obstacles),
            *((c.position, str(c.value)) for c in self.crystals),
            (self.my_position, "M"), (self.opponent_position, "O")
        ]:
            self.board[y][x] = symbol
        self.valid_moves = [m for m in MOVES if self._free(self._step(m))]
        self._paths = None

    def _step(self, move):
        dx, dy = MOVES[move]
        x, y = self.my_position
        return x + dx, y + dy

    def _free(self, pos):
        x, y = pos
        return (0 <= x < self.width and 0 <= y < self.height
                and self.board[y][x] not in ("#", "O"))

    def is_valid_move(self, direction):
        return direction in self.valid_moves

    def position_after_move(self, direction):
        return self._step(direction) if self.is_valid_move(direction) else self.my_position

    def _path(self, target):
        if target is None:
            return inf, "stay"
        if self._paths is None:
            # One breadth-first search per snapshot, even for many targets.
            paths = {self.my_position: (0, "stay")}
            queue = deque([self.my_position])
            while queue:
                x, y = queue.popleft()
                distance, first = paths[x, y]
                for move, (dx, dy) in MOVES.items():
                    pos = x + dx, y + dy
                    if pos not in paths and self._free(pos):
                        paths[pos] = distance + 1, first if distance else move
                        queue.append(pos)
            self._paths = paths
        pos = target.position if isinstance(target, Crystal) else tuple(target)
        return self._paths.get(pos, (inf, "stay"))

    def distance_to(self, target):
        return self._path(target)[0]

    def move_towards(self, target):
        return self._path(target)[1]

    def crystals_within(self, distance):
        return [c for c in self.crystals if self.distance_to(c) <= distance
                and self.distance_to(c) != inf]

    def nearest_crystal(self):
        return min(self.crystals_within(inf), key=self.distance_to, default=None)

    def nearest_gold(self):
        return min((c for c in self.crystals_within(inf) if c.value == 3),
                   key=self.distance_to, default=None)

    def get_crystal_at(self, position):
        return next((c for c in self.crystals if c.position == position), None)
