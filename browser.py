"""Small JSON bridge for the trusted engine worker."""
import json
from engine import Match, bot_seed


def handle(data):
    global match
    if "seed" in data:
        seed = data["seed"]
        match = Match(seed, data["names"])
        return dict(state=match.initial, seeds=[str(bot_seed(seed, i)) for i in range(2)])
    frame = match.step(data["actions"])
    if frame["turn"] == match.rounds:
        return dict(replay=match.replay())
    return dict(state=frame)
