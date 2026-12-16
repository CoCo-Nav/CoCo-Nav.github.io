from pathlib import Path
import json
import os
import sys
import time
import uuid

import requests

run = Path(sys.argv[1])
# Support a Studio renderer or the per-GPU workers used for bulk capture.
gpu = int(sys.argv[2]) if len(sys.argv) > 2 else None
default_port = 8771 if gpu is None else 22310 + gpu
endpoint = os.getenv("CITYNAV_RENDER_URL", f"http://127.0.0.1:{default_port}").rstrip(
    "/"
)
frames = run / "frames"
frames.mkdir(exist_ok=True)
s = requests.Session()
s.trust_env = False
stream = str(uuid.uuid4())
now = time.time()
for i, line in enumerate(open(run / "states.jsonl")):
    target = frames / f"{i:05d}.jpg"
    if target.exists():
        continue
    state = json.loads(line)
    if state.get("nativeMap"):
        raise ValueError("Use native_flight.py for native CityNav maps")
    for attempt in range(4):
        try:
            v = dict(
                state,
                stream=stream,
                key=str(uuid.uuid4()),
                method="city-ue",
                imageFormat="jpeg",
                presentation="cinematic",
            )
            r = s.post(f"{endpoint}/eden/photo/frame", json=v, timeout=530)
            if not r.ok:
                print(r.status_code, r.content[:420])
            r.raise_for_status()
            assert (
                int(r.headers["X-CityNav-Tick"]) == state["tick"]
                and r.content[:2] == b"\xff\xd8"
            ), r.headers
            target.write_bytes(r.content)
            if not i % 200:
                print(run.name, i, time.time() - now)
            break
        except Exception as e:
            if attempt == 3:
                raise
            print(e)
            time.sleep(1)
print("done", i + 1, time.time() - now)
