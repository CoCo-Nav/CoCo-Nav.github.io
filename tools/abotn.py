"""Record selected CoCo ABotN-Bench runs against the project's 3DGS server."""

from pathlib import Path
import sys, argparse, json, os, math, subprocess

SITE = Path(__file__).resolve().parents[1]
ROOT = SITE.parent
sys.path.insert(0, str(ROOT))
from scipy.spatial.transform import Rotation, Slerp
import numpy as np
from abotn_bench import eval_runner as bench

REF = ROOT / ".eden/results/abotn_bench/coap_v105_full"


class CaptureRenderer(bench.LocalGaussianRenderer):
    def render_at_pose(self, pose, scene_id, *args, **kwargs):
        images = super().render_at_pose(pose, scene_id, *args, **kwargs)
        self.poses.append(np.asarray(pose).copy().tolist())
        return images


class Logged:
    """Record published telemetry without changing the agent's predictions."""

    def __init__(self, policy):
        self.policy = policy
        self.rows = []

    def __getattr__(self, name):
        return getattr(self.policy, name)

    def predict(self, observation):
        res = self.policy.predict(observation)
        telemetry = self.policy.agent.telemetry()
        policy = telemetry.get("policy", {})
        entry = dict(
            distance=float(observation.distance_to_goal),
            target=np.asarray(observation.target_position).tolist(),
            fired=policy.get("fired_skills", []),
            mode=policy.get("mode_tag", ""),
            version=telemetry.get("registry_version"),
            heading=np.asarray(observation.rotation).tolist(),
            waypoints=np.asarray(res.waypoint).tolist(),
        )
        self.rows.append(entry)
        return res


def record(work, split, scene_id, task_id, url):
    spec = bench.SPLIT_CONFIGS[split]
    scene = bench.SelectedGaussianScene(spec["data_dir"], spec["map_dir"], [scene_id])
    (episode,) = scene.episodes
    (task,) = [t for t in episode.tasks if t.task_id == task_id]
    episode.tasks = [task]
    root = work / split
    dest = root / scene_id / task_id
    dest.mkdir(parents=True, exist_ok=True)
    renderer = CaptureRenderer(
        render_url=url,
        camera_config=bench.CameraConfig(),
        num_views=3,
        render_scale=spec["render_scale"],
    )
    renderer.poses = []
    agent = Logged(
        bench.create_agent(
            "coap",
            device="cuda:0",
            arrive_threshold=spec["arrive_threshold"],
            mode=spec["mode"],
        )
    )
    try:
        if split == "poi":
            config = bench.PoiGoalEvalConfig(
                render_url=url,
                max_steps=100,
                arrive_threshold=spec["arrive_threshold"],
                collision_mode=spec["collision_mode"],
                occ_dilation_meters=spec["occ_dilation_meters"],
            )
            evaluator = bench.ContextPoiGoalEvaluator(
                scene=scene,
                renderer=renderer,
                config=config,
                output_dir=str(root),
                split_id=split,
            )
            evaluator.evaluate(agent, result_path=str(dest / "summary.json"))
        else:
            config = bench.make_eval_config(
                mode=spec["mode"], render_url=url, max_steps=100
            )
            evaluator = bench.ContextPointGoalEvaluator(
                scene=scene,
                renderer=renderer,
                config=config,
                output_dir=str(root),
                split_id=split,
            )
            evaluator.evaluate(agent)
    finally:
        if hasattr(agent, "close"):
            agent.close()
    data = dict(poses=renderer.poses, decisions=agent.rows)
    (dest / "path.json").write_text(json.dumps(data))


FPS = 24


def camera_path(folder):
    track = json.loads((folder / "path.json").read_text())
    poses = np.array(track["poses"])
    decisions = track["decisions"]
    xyz = poses[:, :3, 3]
    local = np.array([d["target"] for d in decisions])
    world = (
        xyz[:-1, :2]
        + np.linalg.solve(poses[:-1, :2, :2].transpose(0, 2, 1), local[:, :, None])[
            :, :, 0
        ]
    )
    assert np.ptp(world, axis=0).max() < 1e-4
    goal = world.mean(axis=0)
    assert np.allclose(poses[:-1], np.array([d["heading"] for d in decisions]))
    rotations = Rotation.from_matrix(poses[:, :3, :3])
    path = Slerp(np.arange(len(poses)), rotations)
    step_starts = []
    frames = []
    for i, d in enumerate(decisions):
        step_starts.append(len(frames))
        distance = np.linalg.norm(xyz[i + 1] - xyz[i])
        angle = (rotations[i].inv() * rotations[i + 1]).magnitude()
        speed = {"outdoor": 1.86, "indoor": 1.05, "poi": 1.58}[folder.parts[-3]]
        n = max(8, round(distance * FPS / speed), round(math.degrees(angle) * FPS / 87))
        for j in range(n):
            t = j / n
            eased = t * t * (3 - 2 * t) if angle > 0.38 else t
            pose = np.eye(4)
            pose[:3, 3] = (1 - t) * xyz[i] + t * xyz[i + 1]
            pose[:3, :3] = path(i + eased).as_matrix()
            frames.append((pose, i))
    step_starts.append(len(frames))
    frames.extend([(poses[-1], len(decisions))] * 18)
    return frames, step_starts, goal, decisions


def film(folder, port):
    url = f"http://127.0.0.1:{port}/render_gs"
    frames, steps, goal, _ = camera_path(folder)
    print("frames", len(frames), "steps", steps, "goal", goal)
    out = folder / "movie"
    out.mkdir(exist_ok=True)
    f = 508.0
    camera = bench.CameraConfig(width=1152, height=648, fx=f, fy=f, cx=576.0, cy=324.0)
    renderer = bench.LocalGaussianRenderer(
        render_url=url, camera_config=camera, num_views=1, render_scale=1.35, timeout=85
    )
    for i, (pose, _) in enumerate(frames):
        file = out / f"{i:04d}.jpg"
        if file.exists():
            continue
        if i > steps[-1]:
            file.write_bytes((out / f"{steps[-1]:04d}.jpg").read_bytes())
            continue
        (frame,) = renderer.render_at_pose(pose, folder.parent.name)
        assert frame.size == (1152, 648), frame.size
        frame.save(file, quality=95)
        if not i % 100:
            print(folder, i)
    print("done", folder)


CLIPS = (
    ("outdoor", "cross1", "traj_11", "point-outdoor", 427),
    ("indoor", "0813_841249", "traj_11", "point-indoor", 143),
    ("poi", "20260212163520", "traj_2", "poi-entrance", 137),
)


def export(folder, slug, poster, encode):
    split, scene, task = folder.parts[-3:]
    frames, starts, goal, decisions = camera_path(folder)
    ref = json.loads((REF / split / scene / task / "result.json").read_text())
    r = json.loads((folder / "result.json").read_text())
    assert r["steps"] == ref["steps"] == len(decisions)
    assert r["status"] == ref["status"] == "stop"

    def scores(d):
        m = d["metrics"]
        if split == "poi":
            return d["success"], m["collision_count"], d["spl"]
        return m["success_new"], m["path_collision_count"], m["spl_new"]

    assert scores(r) == scores(ref) and scores(r)[:2] == (True, 0)
    for k in ("distance_to_goal", "travel_length"):
        assert abs(r[k] - ref[k]) < 0.01, (k, r[k], ref[k])
    assert (
        abs(r["distance_to_goal"] - np.linalg.norm(frames[-1][0][:2, 3] - goal))
        < 0.0001
    )
    registry = json.loads((SITE / "assets/data/skills.json").read_text())
    priorities = {item["name"]: item["priority"] for item in registry["skills"]}
    assert all(
        d["version"] == registry["version"] == 105 and d["fired"] for d in decisions
    )
    actions = [[priorities[name] for name in d["fired"]] for d in decisions]
    samples = []
    cm = lambda x: round(x * 100)
    # ABotN's target is expressed in metres, front/left in the local frame.
    # Positive CSS rotation turns clockwise, hence the negated left component.
    for pose, step in frames:
        x, y = pose[:2, 3]
        delta = goal - pose[:2, 3]
        front, left = pose[:2, :2].T @ delta
        angle = math.degrees(math.atan2(-left, front))
        samples.append([cm(x), cm(y), round(angle, 1), cm(np.linalg.norm(delta)), step])
    assert len(list((folder / "movie").glob("*.jpg"))) == len(frames)
    if encode:
        out = SITE / "assets/motion"
        ff = [os.environ.get("FFMPEG", "ffmpeg"), "-loglevel", "error", "-y"]
        subprocess.run(
            [
                *ff,
                "-framerate",
                str(FPS),
                "-i",
                folder / "movie/%04d.jpg",
                "-frames:v",
                str(len(frames)),
                "-vf",
                "scale=out_range=tv,format=yuv420p",
                "-c:v",
                "libx264",
                "-threads",
                "10",
                "-preset",
                "medium",
                "-crf",
                "21",
                "-g",
                str(FPS),
                "-movflags",
                "+faststart",
                "-an",
                out / (slug + ".mp4"),
            ],
            check=True,
        )
        for i, suffix in ((0, "-first"), (poster, "")):
            subprocess.run(
                [
                    *ff,
                    "-i",
                    folder / "movie" / f"{i:04d}.jpg",
                    "-quality",
                    "87",
                    out / (slug + suffix + ".webp"),
                ],
                check=True,
            )
    print(
        split,
        scene,
        task,
        "steps",
        r["steps"],
        "frames",
        len(frames),
        "endpoint difference (m)",
        r["distance_to_goal"] - ref["distance_to_goal"],
    )
    return dict(
        id=slug,
        split=split,
        scene=scene,
        task=task,
        length=round(r["travel_length"], 2),
        fps=FPS,
        time=len(frames) / FPS,
        steps=r["steps"],
        spl=round(100 * scores(r)[2], 2),
        goal=[cm(g) for g in goal],
        frames=samples,
        actions=actions,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("work", type=Path)
    parser.add_argument("--port", type=int, default=7036)
    parser.add_argument(
        "--capture",
        action="store_true",
        help="rerun selected tasks and render the camera path",
    )
    parser.add_argument(
        "--data-only",
        action="store_true",
        help="verify and export telemetry without encoding",
    )
    args = parser.parse_args()
    results = []
    for split, scene, task, slug, poster in CLIPS:
        dest = args.work.resolve() / split / scene / task
        if args.capture:
            if (dest / "movie").exists():
                parser.error("Use a fresh working directory for capture")
            record(
                args.work.resolve(),
                split,
                scene,
                task,
                f"http://127.0.0.1:{args.port}/render_gs",
            )
            film(dest, args.port)
        results.append(export(dest, slug, poster, not args.data_only))
    (SITE / "assets/data/abotn.js").write_text(
        "// Generated by tools/abotn.py\nwindow.COCO_ABOTN="
        + json.dumps(results, separators=(",", ":"))
        + ";\n"
    )
