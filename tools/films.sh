#!/usr/bin/env bash
# Encode the four Cycles sequences or the CityNav FPV frames at 24 fps.
set -euo pipefail

if [[ $# != 2 ]]; then
  echo "Usage: bash films.sh skills|flight FRAME_ROOT" >&2
  exit 2
fi
site=$(cd "$(dirname "$0")/.." && pwd)
cd "$2"
out="$site/assets/motion"
mkdir -p "$out"
ffmpeg_bin=$(printenv FFMPEG || echo ffmpeg)
case "$1" in
  skills)
    for folder in h0 h1 h2 h3; do
      for ((i=0;i<120;i++)); do
        printf "file '%s/%04d.jpg'\n" "$folder" "$i"
      done
    done > skills.txt
    "$ffmpeg_bin" -loglevel error -y -f concat -safe 1 -i skills.txt \
      -vf 'setpts=N/(24*TB),scale=out_range=tv,format=yuv420p' -r 24 \
      -g 24 -an -movflags +faststart -threads 12 -c:v libx264 -preset slow -crf 23 "$out/skills.mp4"
    "$ffmpeg_bin" -loglevel error -y -i h0/0009.jpg -quality 86 "$out/skills.webp"
    ;;
  flight)
    roll="rotate='(0.034*sin(2*PI*t/5)+0.088*sin(2*PI*t/5-2.6)*pow(sin(PI*t/5),2))':bilinear=1"
    "$ffmpeg_bin" -loglevel error -y -framerate 24 -i 'frames/%05d.jpg' \
      -vf "$roll,crop=816:460,scale=960:540:out_range=tv:flags=lanczos,format=yuv420p" \
      -g 24 -an -movflags +faststart -threads 8 -c:v libx264 -preset medium -crf 20 "$out/flight.mp4"
    "$ffmpeg_bin" -loglevel error -y -i "$out/flight.mp4" -frames:v 1 -quality 85 "$out/flight.webp"
    ;;
  *) echo "Choose skills or flight" >&2; exit 2 ;;
esac
