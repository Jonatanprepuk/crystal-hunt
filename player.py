"""Single robot runtime. Only run external submissions inside a sandbox."""
import contextlib
import json
import random
import sys
import traceback

from api import Game, normalize_action


class Output:
    def __init__(self):
        self.text = ""

    def write(self, text):
        self.text += text[:512 - len(self.text)]
        return len(text)

    def flush(self):
        pass


class Player:
    def request(self, data):
        output = Output()
        action = "stay"
        try:
            with contextlib.redirect_stdout(output), contextlib.redirect_stderr(output):
                if "code" in data:
                    self.seat = data["seat"]
                    random.seed(int(data["seed"]))
                    namespace = {"__name__": "robot"}
                    exec(compile(data["code"], "robot.py", "exec"), namespace)
                    self.move = namespace.get("make_move")
                    if not callable(self.move):
                        raise ValueError("Definiera funktionen make_move(game).")
                else:
                    action = normalize_action(self.move(Game(data, self.seat)))
            return dict(action=action, output=output.text)
        except BaseException as exc:
            lines = [f.lineno for f in traceback.extract_tb(exc.__traceback__)
                     if f.filename == "robot.py"]
            line = getattr(exc, "lineno", None) or (lines[-1] if lines else None)
            prefix = f"Rad {line} · " if line else ""
            return dict(error=f"{prefix}{type(exc).__name__} – {exc}"[:400])


if __name__ == "__main__":
    player = Player()
    for line in sys.stdin:
        print(json.dumps(player.request(json.loads(line))), flush=True)
