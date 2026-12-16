# CityNav FPV tour

The 60-second film opens with six native CARLA shots and continues through six procedural CityNav streets. The camera follows a designed path. CityEngine advances the traffic and pedestrians. The Test replays player uses separate footage from policy runs.

| Start | Map | Establishing pass | Street-level pass | Link |
| --- | --- | --- | --- | --- |
| 00:00 | `Town10HD_Opt` | `native-02-s22` | 00:05 · `native-05-s14` · café group | [Downtown](https://coco-nav.github.io/?tour=downtown#citynav) |
| 00:10 | `Town_C` | `native-06-s14` | 00:16 · `native-06-s11` · oncoming pedestrians | [Jiading](https://coco-nav.github.io/?tour=jiading#citynav) |
| 00:20 | `Town15` | `native-07-s14` | 00:26 · `native-07-s17` · cyclist passing | [Barcelona campus](https://coco-nav.github.io/?tour=campus#citynav) |

The remaining six shots start at 00:30, 00:35, 00:40, 00:45, 00:50 and 00:55. They show the waterfront promenade, a signalized junction, a cyclist riding along the curb, a group at the market, a snowy stop sign and a rainy intersection.

The [shot list](../assets/data/flight.js) drives the twelve chapter buttons, captions, previous and next controls, and thumbnail export. Each entry specifies the start time, preview time, place, lighting and both languages. After changing the edit, update the list and run `node tools/flight_stills.mjs` to extract previews from the film. The player accepts a link to any shot, such as [the café at 00:05](https://coco-nav.github.io/?tour=cafe#citynav). See [credits](../assets/credits.md) for map and model sources.

## Render from the two checkouts

The commands below run from the website root with [CoCo](https://github.com/CoCo-Nav/CoCo) in the sibling `../CoCo` directory. Set `COCO_ROOT` to use a different checkout. Follow the [GPU setup guide](https://github.com/CoCo-Nav/CoCo/blob/main/docs/en/setup.md) including the additional CARLA maps and UE street renderer. Use FFmpeg with libx264 and libwebp, or set `FFMPEG` to a compatible executable.

```bash
export COCO_ROOT="$(cd ../CoCo && pwd)"
work="$(mktemp -d)"
node tools/flight.mjs "$work/states"
python3 tools/native_flight.py "$work/states" "$work" --check
```

The check validates all native scene IDs, map names and frame counts on CPU. Native capture starts an offscreen CARLA instance on the selected device and closes it after rendering. The default device index is 0. To capture a single map use `--chapter downtown`, `--chapter jiading` or `--chapter campus`. Give concurrent jobs different GPUs and RPC ports.

```bash
(
  site="$PWD"
  cd "$COCO_ROOT"
  source tools/eden/env.sh
  cd "$site"
  "$EDEN_PY" tools/native_flight.py "$work/states" "$work" --gpu 0 --port 26551
  "$EDEN_PY" tools/flight.py "$work/states" "$work"
)
```

For the procedural frames start the CoCo render service with `bash scripts/studio_ctl.sh start render` from the **CoCo** directory. The default URL is `http://127.0.0.1:8771`. Set `CITYNAV_RENDER_URL` to use an existing service on another port. Run the capture command from the **website** root. Use a fresh work directory after changing a path because the street capture resumes existing files.

```bash
(
  site="$PWD"
  cd "$COCO_ROOT"
  source tools/eden/env.sh
  cd "$site"
  "$EDEN_PY" tools/capture.py "$work"
)
bash tools/films.sh flight "$work"
bash tools/flight_previews.sh
```

The encoder checks for 240 frames per native chapter and 720 procedural frames. It writes a seekable 1280 × 720 H.264 film at 24 fps, a poster and twelve chapter thumbnails to the site. The preview command copies the three native map covers and makes 5-second WebP loops at twice playback speed for the two CoCo READMEs. Use `bash tools/films.sh flight-master "$work"` for a higher bitrate copy at `$work/flight-master.mp4`. If you started a dedicated render service, stop it with `bash scripts/studio_ctl.sh stop render` in CoCo.
