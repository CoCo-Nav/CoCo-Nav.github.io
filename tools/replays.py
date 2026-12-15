"""Pair every recorded control step with its frame. Each video ends on the terminal state."""

from pathlib import Path
import gzip
import json
import argparse
import os
import subprocess

SITE = Path(__file__).resolve().parents[1]
TEST = SITE.parent / ".eden/results/citynav_coap_v105_test/coap"
EPISODES = ("plaza-08-s08", "clinic-08-s19", "boulevard-08-s09")
registry = json.loads((SITE / "assets/data/skills.json").read_text())
priorities = {item["name"]: item["priority"] for item in registry["skills"]}


def episode(name, work):
    folder = TEST / name
    verification = json.loads((work / name / "verified.json").read_text())
    assert verification["maxDev"] < 1e-4 and verification["reason"] == "arrived"
    meta = json.loads((folder / "result.json").read_text())
    result = meta["result"]
    assert meta["registry_version"] == registry["version"] == 105 and result["success"]
    assert result["score"] == verification["score"]
    modes = []
    labels = []
    actions = []
    frames = []
    with gzip.open(folder / "trace.jsonl.gz", "rt") as trace:
        for line in trace:
            row = json.loads(line)
            if "step" not in row:
                continue
            assert (
                len(frames) + 1 == row["step"]
                and abs(row["sim_s"] * 10 - len(frames)) < 0.001
            )
            ego = row["ego"]
            mode = row["policy"]["mode"]
            if mode not in modes:
                modes.append(mode)
            ids = [priorities[n] for n in row["skills"]]
            if ids not in actions:
                actions.append(ids)
            boxes = []
            for obj in row["detections"]:
                if obj.get("bbox") and obj["forward_m"] <= 10 and obj["score"] >= 0.5:
                    name_id = obj["category"]
                    if name_id not in labels:
                        labels.append(name_id)
                    boxes.append(
                        [labels.index(name_id), *[round(1000 * x) for x in obj["bbox"]]]
                    )
            # Pose in centimeters, speed in cm/s, route remaining in decimeters.
            frames.append(
                [
                    round(ego["x"] * 100),
                    round(ego["z"] * 100),
                    round(ego["speed_mps"] * 100),
                    round(row["route"]["remaining_m"] * 10),
                    modes.index(mode),
                    actions.index(ids),
                    boxes,
                ]
            )
    assert len(frames) == result["steps"] == verification["steps"]
    frames.append(
        [
            round(verification["x"] * 100),
            round(verification["z"] * 100),
            0,
            0,
            -1,
            -1,
            [],
        ]
    )
    assert len(frames) == len(list((work / name / "frames").glob("*.jpg")))
    return dict(
        id=name,
        track=meta["eval_track"][-1].upper(),
        length=meta["route_length_m"],
        time=result["sim_time_s"],
        score=result["score"],
        frames=frames,
        modes=modes,
        labels=labels,
        actions=actions,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("work", type=Path)
    parser.add_argument(
        "--capture",
        action="store_true",
        help="replay against a local CityNav rendering service",
    )
    parser.add_argument(
        "--gpu", type=int, default=0, help="server port offset from 22310"
    )
    args = parser.parse_args()
    if args.capture:
        import sys

        for tag, poster in zip(EPISODES, (1601, 1259, 260)):
            dest = args.work.resolve() / tag
            subprocess.run(
                ["node", SITE / "tools/states.mjs", TEST / tag, dest],
                cwd=SITE.parent,
                check=True,
            )
            subprocess.run(
                [sys.executable, SITE / "tools/capture.py", dest, str(args.gpu)],
                check=True,
            )
            ff = [os.getenv("FFMPEG", "ffmpeg"), "-loglevel", "error", "-y"]
            subprocess.run(
                [
                    *ff,
                    "-framerate",
                    "30",
                    "-i",
                    dest / "frames/%05d.jpg",
                    "-vf",
                    "scale=out_range=tv,format=yuv420p",
                    "-c:v",
                    "libx264",
                    "-crf",
                    "24",
                    "-g",
                    "30",
                    "-preset",
                    "slow",
                    "-movflags",
                    "+faststart",
                    SITE / "assets/motion" / (tag + ".mp4"),
                ],
                check=True,
            )
            subprocess.run(
                [
                    *ff,
                    "-i",
                    dest / "frames" / f"{poster:05d}.jpg",
                    "-quality",
                    "84",
                    SITE / "assets/motion" / (tag + ".webp"),
                ],
                check=True,
            )
            subprocess.run(
                [
                    *ff,
                    "-i",
                    dest / "frames" / "00000.jpg",
                    "-quality",
                    "84",
                    SITE / "assets/motion" / (tag + "-first.webp"),
                ],
                check=True,
            )
    data = [episode(name, args.work) for name in EPISODES]
    (SITE / "assets/data/runs.js").write_text(
        "window.COCO_RUNS=" + json.dumps(data, separators=(",", ":")) + ";\n"
    )
