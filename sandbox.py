"""One disposable player process per seat per match, JSON lines over pipes."""
import json
import os
from pathlib import Path
import select
import subprocess
import sys
import time
import uuid

from api import normalize_action

ROOT = Path(__file__).resolve().parent
IMAGE = "python:3.12-slim"
LIMIT = 65536
TIMEOUT = 1.5
REFERENCES = ("StraightBot", "RandomBot", "GreedyBot")


def check_docker():
    try:
        subprocess.run(["docker", "image", "inspect", IMAGE], check=True,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=10)
    except (OSError, subprocess.SubprocessError):
        raise SystemExit(f"Docker or {IMAGE} unavailable. Start Docker and run 'docker pull {IMAGE}'. No submissions executed.")


def command(container):
    directory = "/opt/hunt" if container else str(ROOT)
    bootstrap = f"import sys,runpy; sys.path.insert(0,{directory!r}); runpy.run_module('player',run_name='__main__')"
    args = ["-I", "-B", "-u", "-S", "-c", bootstrap]
    if not container:
        return [sys.executable, *args]
    mounts = []
    for file in ("player.py", "api.py"):
        mounts.extend(["--mount", f"type=bind,src={ROOT / file},dst={directory}/{file},readonly"])
    return ["docker", "run", "--rm", "-i", "--name", container, "--pull=never",
            "--network=none", "--read-only", "--cap-drop=ALL", "--security-opt=no-new-privileges",
            "--user=65534:65534", "--pids-limit=8", "--cpus=1", "--memory=128m",
            "--memory-swap=128m", "--ulimit", "nofile=64:64", "--log-driver=none",
            *mounts, IMAGE, "python", *args]


class Worker:
    def __init__(self, path, seat, seed, reference=False):
        if reference and (path.parent != ROOT / "bots" or path.stem not in REFERENCES or path.is_symlink()):
            raise ValueError("Only bundled reference bots can run without Docker")
        if path.is_symlink() or not path.is_file() or path.suffix != ".py" or path.stat().st_size > LIMIT:
            raise ValueError("Expected a regular .py file up to 64 KiB")
        code = path.read_text(encoding="utf-8-sig")
        self.container = None if reference else "hunt-" + uuid.uuid4().hex
        self.proc = subprocess.Popen(command(self.container), stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                     stderr=subprocess.DEVNULL, bufsize=0)
        try:
            os.set_blocking(self.proc.stdin.fileno(), False)
            # Startup overhead is separate from the participant's time budget.
            self.exchange(dict(code="def make_move(game): return 'stay'", seat=seat, seed=0), 15)
            self.exchange(dict(code=code, seat=seat, seed=seed))
        except BaseException:
            self.close()
            raise

    def exchange(self, message, timeout=TIMEOUT):
        deadline = time.monotonic() + timeout
        data = memoryview((json.dumps(message) + "\n").encode())
        pipe = self.proc.stdin.fileno()
        while data:
            if not select.select([], [pipe], [], max(0, deadline - time.monotonic()))[1]:
                raise TimeoutError("Robot stopped reading")
            data = data[os.write(pipe, data):]
        pipe = self.proc.stdout.fileno()
        line = bytearray()
        while not line.endswith(b"\n"):
            remaining = deadline - time.monotonic()
            if remaining <= 0 or not select.select([pipe], [], [], remaining)[0]:
                raise TimeoutError(f"Time limit exceeded ({timeout}s)")
            chunk = os.read(pipe, 8192)
            if not chunk:
                raise ValueError("Robot process exited")
            line.extend(chunk)
            if len(line) > 8192:
                raise ValueError("Excessive output")
        answer = json.loads(line)
        if not isinstance(answer, dict) or "action" not in answer or answer.get("error"):
            detail = answer.get("error") if isinstance(answer, dict) else None
            raise ValueError(str(detail or "Invalid robot response")[:400])
        return normalize_action(answer["action"])

    def close(self):
        self.proc.stdin.close()
        try:
            self.proc.wait(timeout=0.1)
        except subprocess.TimeoutExpired:
            self.proc.kill()
            self.proc.wait()
        finally:
            self.proc.stdout.close()
            if self.container and self.proc.returncode != 0:
                subprocess.run(["docker", "rm", "-f", self.container], timeout=10,
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
