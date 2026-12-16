"""Render the three native chapters of the CityNav FPV tour.

Run flight.mjs first. Each key contains eye XYZ, target XYZ and roll in
degrees. Units are metres and Y points up, following CityNav conventions.
"""

import argparse
from dataclasses import dataclass
import json
import math
import os
from pathlib import Path
import sys

FPS = 24
COCO = Path(os.getenv("COCO_ROOT", Path(__file__).resolve().parents[2] / "CoCo"))
RUNTIME = Path(os.getenv("CITYNAV_EDEN_ROOT", COCO / ".eden"))


@dataclass(frozen=True)
class Shot:
    episode: str
    seconds: int
    fov: int
    keys: tuple
    start: float = 0.0
    rate: float = 1.0


# The first pass establishes the location. The second follows a social encounter.
CHAPTERS = {
    "downtown": (
        "Town10HD_Opt",
        "daylight",
        (
            Shot(
                "native-02-s22",
                5,
                84,
                (
                    (-43, 35, 42, -48, 6, -29, 0),
                    (-45, 26, 29, -51, 5, -21, -5),
                    (-48, 17, 15, -53, 4, -15, -7),
                    (-49.2, 8, 1, -48, 3, -21, 4),
                    (-47.3, 3.5, -14, -46, 2, -30, 5),
                    (-46, 3.8, -28, -45, 2.4, -47, 0),
                ),
            ),
            Shot(
                "native-05-s14",
                5,
                87,
                (
                    (-46, 10, 31, -41, 1.1, 54, -3),
                    (-45.2, 5.2, 40, -38, 1.3, 56, -8),
                    (-41, 3.1, 50, -34, 1.3, 57, -11),
                    (-37.4, 2.4, 56.2, -32.4, 1.35, 57.4, -7),
                    (-35.4, 2.2, 60.1, -32, 1.3, 57.1, -2),
                    (-31.3, 2.8, 62.8, -31.8, 1.35, 57.6, 5),
                    (-27.3, 5.7, 64.4, -32.6, 1.1, 56.9, 1),
                ),
                start=5.0,
            ),
        ),
    ),
    "jiading": (
        "Town_C",
        "after-rain",
        (
            Shot(
                "native-06-s14",
                6,
                88,
                (
                    (528, 3.9, 206.5, 544, 2.1, 196, -2),
                    (533.4, 2.5, 200, 549, 1.55, 194, -7),
                    (541.3, 1.85, 194.0, 557, 1.5, 188, -4),
                    (550.5, 2.2, 189.1, 568, 1.3, 182, 4),
                    (561, 3.6, 186, 578, 1.5, 175, 6),
                    (572, 2.4, 179.6, 586, 1.5, 170, -6),
                    (585, 1.4, 169.4, 605, 1.6, 159, -3),
                ),
            ),
            Shot(
                "native-06-s11",
                4,
                82,
                (
                    (619, 4, 158.6, 627.1, 1.25, 155.5, 3),
                    (621.4, 2.35, 158.25, 627.1, 1.27, 155.5, 6),
                    (623.7, 1.75, 158.1, 627.1, 1.23, 155.5, 5),
                    (626.0, 1.55, 159.2, 627, 1.25, 155.6, 0),
                    (628.7, 1.9, 159.9, 627, 1.2, 155.8, -6),
                    (631.7, 3.35, 160.8, 627, 1.2, 155.5, -4),
                ),
                start=0.5,
            ),
        ),
    ),
    "campus": (
        "Town15",
        "daylight",
        (
            Shot(
                "native-07-s14",
                6,
                88,
                (
                    (-92, 188, 148, -146, 155, 179, 2),
                    (-108, 179, 156, -146, 152, 175, 7),
                    (-119, 170, 162, -139, 152, 172, 10),
                    (-128, 161, 169, -137, 152, 178, -4),
                    (-139, 157.2, 177, -146, 152.3, 193, -11),
                    (-146, 155.4, 189, -151, 154, 206, -5),
                    (-152, 156.5, 203, -157, 155.5, 220, 4),
                    (-158.3, 159, 218, -163, 157, 235, 1),
                ),
            ),
            Shot(
                "native-07-s17",
                4,
                84,
                (
                    (-163.3, 162, 270.1, -155, 159.62, 267, -4),
                    (-161.4, 160.8, 269.6, -155.4, 159.64, 266.9, -7),
                    (-159, 160.1, 269.6, -156, 159.55, 266.3, -3),
                    (-156.35, 159.85, 269.3, -156.8, 159.6, 265.9, 3),
                    (-154.1, 160.2, 268.23, -157.2, 159.5, 265.4, 6),
                    (-151.6, 162.55, 267.65, -157.4, 159.4, 265.1, 3),
                ),
                rate=0.75,
            ),
        ),
    ),
}


def spline(keys, t):
    """Uniform Catmull-Rom spline with linear extrapolation at each end."""
    u = t * (len(keys) - 1)
    i = min(int(u), len(keys) - 2)
    u -= i
    b, c = keys[i : i + 2]
    a = keys[i - 1] if i else [2 * x - y for x, y in zip(b, c)]
    d = keys[i + 2] if i + 2 < len(keys) else [2 * y - x for x, y in zip(b, c)]
    return [
        b
        + 0.5
        * u
        * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))
        for a, b, c, d in zip(a, b, c, d)
    ]


def snapshot(states, seconds):
    """Interpolate actor transforms from adjacent 20 Hz CityEngine ticks."""
    pos = seconds / states["stepSeconds"]
    i = int(pos)
    alpha = pos - i
    before, after = states["frames"][i : i + 2]
    nxt = {row["id"]: row for row in after["actors"]}
    actors = []
    for row in before["actors"]:
        b = nxt.get(row["id"])
        if b is None or math.hypot(b["x"] - row["x"], b["z"] - row["z"]) > 2:
            actors.append(row)
            continue
        actor = row.copy()
        for k in ("x", "y", "z"):
            actor[k] += alpha * (b[k] - row[k])
        actor["yaw"] += alpha * math.remainder(b["yaw"] - row["yaw"], 2 * math.pi)
        actors.append(actor)
    return dict(before, actors=actors, renderTime=seconds)


def sequence(path, name):
    """Generate one complete chapter from the episode snapshots on disk."""
    town, look, shots = CHAPTERS[name]
    for shot in shots:
        path_to_states = path / f"{shot.episode}.json"
        states = json.loads(path_to_states.read_text(encoding="utf-8"))
        frames = shot.seconds * FPS
        for i in range(frames):
            x, y, z, tx, ty, tz, roll = spline(shot.keys, i / (frames - 1))
            scene = snapshot(states, shot.start + i / FPS * shot.rate)
            if (
                scene["episodeId"] != shot.episode
                or Path(scene["nativeMap"]).name != town
            ):
                raise ValueError(
                    f"Unexpected CityNav episode or map in {path_to_states}"
                )
            scene["camera"] = dict(
                eye=[x, y, z], target=[tx, ty, tz], roll=roll, fov=shot.fov, far=400
            )
            yield dict(scene, look=look)


def make_camera(root, gpu, port):
    # Import the renderer only when filming. State checks run on CPU.
    sys.path.insert(0, str(COCO / "tools/visual"))
    from native_city import NativeCity

    class FlightCamera(NativeCity):
        """Use a banked, oversampled RGB sensor only for this film."""

        roll = 0.0

        def _collector(self, blueprint, transform):
            if blueprint.id == "sensor.camera.rgb":
                blueprint.set_attribute("image_size_x", "1600")
                blueprint.set_attribute("image_size_y", "900")
            return super()._collector(blueprint, transform)

        def _transform(self, eye, target):
            transform = super()._transform(eye, target)
            transform.rotation.roll = self.roll
            return transform

        def render(self, scene):
            self.roll = float(scene["camera"]["roll"])
            _, image, _ = self.capture(
                dict(scene, imageFormat="jpeg", presentation="cinematic")
            )
            return image

    return FlightCamera(root, gpu, port)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("states", type=Path, help="Output directory of flight.mjs")
    parser.add_argument("output", type=Path, help="Frame root for films.sh")
    parser.add_argument("--chapter", choices=CHAPTERS, help="Render just this chapter")
    parser.add_argument("--carla-root", type=Path, default=RUNTIME / "carla")
    parser.add_argument("--gpu", default="0")
    parser.add_argument("--port", type=int, default=26551)
    parser.add_argument(
        "--check", action="store_true", help="Validate the paths without starting CARLA"
    )
    args = parser.parse_args()
    camera = None
    try:
        for name in [args.chapter] if args.chapter else CHAPTERS:
            scenes = list(sequence(args.states, name))
            if len(scenes) != 10 * FPS:
                raise ValueError(f"Expected ten seconds for {name}")
            print(f"{name} · {len(scenes)} frames", flush=True)
            if args.check:
                continue
            if camera is None:
                camera = make_camera(args.carla_root, args.gpu, args.port)
            folder = args.output / name
            folder.mkdir(parents=True, exist_ok=True)
            for index, scene in enumerate(scenes):
                (folder / f"{index:04d}.jpg").write_bytes(camera.render(scene))
    finally:
        if camera is not None:
            camera.close()


if __name__ == "__main__":
    main()
