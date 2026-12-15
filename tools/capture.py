from pathlib import Path
import sys, time, json, os, requests, uuid

run = Path(sys.argv[1])
gpu = int(sys.argv[2])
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
            r = s.post(
                f"http://127.0.0.1:{22310 + gpu}/eden/photo/frame", json=v, timeout=530
            )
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
