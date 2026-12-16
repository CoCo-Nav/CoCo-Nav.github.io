"""Generate the six procedural FPV camera paths, in CityNav's x/up/z coordinates."""

import json, math, sys
from pathlib import Path
import numpy as np
from math import pi, sin, cos

source = Path(sys.argv[1])
out = Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)


def CubicSpline(_, keys):
    pts = np.array(keys, dtype=float)
    q = np.vstack([pts[0] * 2 - pts[1], pts, pts[-1] * 2 - pts[-2]])

    def f(t):
        pos = t * (len(pts) - 1)
        j = min(int(pos), len(pts) - 2)
        a, b, c, d = q[j : j + 4]
        u = pos - j
        return b + 0.5 * u * (
            c - a + u * ((2 * a - 5 * b + 4 * c - d) + u * (3 * (b - c) + d - a))
        )

    return f


def sequence():
    for town, look, offset, keys in [
        (
            "waterfront",
            "golden-hour",
            0,
            [
                (-37, 15, 46, -24, 5, 39, 88),
                (-28, 7, 41.3, -17, 2, 40, 91),
                (-18, 2, 39.85, -6, 1.65, 41.9, 93),
                (-9, 1.3, 40.1, 1, 1.7, 42.8, 90),
                (-0.5, 2.4, 42, 7, 2.7, 48, 83),
            ],
        ),
        (
            "boulevard",
            "daylight",
            10,
            [
                (-47, 15, -2, -30, 2, -0.6, 90),
                (-37, 6, -1.6, -23, 1, -0.15, 96),
                (-28, 2.55, -1, -15, 1.5, 0, 100),
                (-17, 3.2, -1, -10, 2.1, -8, 96),
                (-13.2, 4, -11, -13.5, 1.25, -23, 92),
            ],
        ),
        ("waterfront", "after-rain", 51, None),
        (
            "nightmarket",
            "blue-hour",
            0,
            [
                (-36, 6.5, 14.1, -23, 1, 16, 88),
                (-30, 2.7, 14.1, -22, 1, 16, 84),
                (-25.25, 1.55, 13.4, -22.5, 1.12, 16, 79),
                (-20.2, 1.54, 14, -22.2, 1.12, 16.5, 80),
                (-16.6, 4.7, 17.4, -22, 1, 16.8, 92),
            ],
        ),
        (
            "oldtown",
            "light-snow",
            39,
            [
                (17, 9, 42, 20, 1.2, 31, 83),
                (21.7, 4.3, 36, 23, 1.2, 25, 87),
                (22.4, 1.67, 30.8, 23, 1, 23.5, 95),
                (22, 3.12, 24.2, 13, 2.1, 23, 97),
                (12, 4.5, 23.5, 0, 1, 23.7, 89),
            ],
        ),
        (
            "nightmarket",
            "rainy-night",
            43,
            [
                (-11, 11.5, -19, -11, 1, -6, 92),
                (-10.7, 5.8, -5, -11, 1, 8, 98),
                (-10.7, 3.4, 8, -11, 1.5, 20, 102),
                (-8.7, 4.6, 22, 3, 2, 26, 96),
                (6.5, 7, 24.5, 18, 2.6, 24.1, 89),
            ],
        ),
    ]:
        states = json.loads((source / (town + "-movie.json")).read_text())["frames"]
        if keys:
            path = CubicSpline(np.linspace(0, 1, len(keys)), keys)
        for i in range(120):
            t = i / 119
            state = states[offset + i]
            if keys:
                x, y, z, X, Y, Z, fov = path(t)
            else:
                actor = state["actors"][4]
                X = actor["x"] + 0.15
                Y = 1.05
                Z = actor["z"]
                a = -0.62 + 2.61 * t
                radius = 3.35 + 3.75 * (1 - t) ** 4
                x = X + radius * sin(a)
                z = Z - radius * cos(a)
                y = 1.60 + 2.42 * (1 - t) ** 4 + 0.53 * t**2
                fov = 77 + 9 * cos(2 * pi * t)
            cam = dict(eye=[x, y, z], target=[X, Y, Z], fov=fov, far=180)
            yield dict(state, look=look, camera=cam)


with (out / "states.jsonl").open("w") as fp:
    for s in sequence():
        print(json.dumps(s), file=fp)
