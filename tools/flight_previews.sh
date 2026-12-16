#!/usr/bin/env bash
# Sync stills and short, linked README loops with the website's release film.
set -euo pipefail
site=$(cd "$(dirname "$0")/.." && pwd)
code=${COCO_ROOT:-"$site/../CoCo"}
dest="$code/docs/media/citynav"
[[ -d "$dest" ]] || { echo "Set COCO_ROOT to the CoCo checkout" >&2; exit 1; }
for shot in downtown:0 jiading:10 campus:20; do
  name=${shot%:*}
  cp "$site/assets/citynav/$name.webp" "$dest/$name.webp"
  "${FFMPEG:-ffmpeg}" -loglevel error -y -ss "${shot#*:}" -t 10 \
    -i "$site/assets/motion/flight.mp4" -an \
    -vf 'setpts=PTS/2,fps=12,scale=416:234:flags=lanczos,format=yuv420p' \
    -c:v libwebp_anim -loop 0 -quality 58 "$dest/$name-tour.webp"
done
