#!/usr/bin/env bash
# Encode the four Cycles sequences or the CityNav FPV frames at 24 fps.
set -euo pipefail

if [[ $# != 2 ]]; then
  echo "Usage: bash films.sh skills|flight|flight-master FRAME_ROOT" >&2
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
  flight|flight-master)
    destination="$out/flight.mp4"
    quality=(-crf 23 -maxrate 4300k -bufsize 6800k)
    if [[ "$1" == flight-master ]]; then
      destination="$PWD/flight-master.mp4"
      quality=(-crf 20)
    fi
    # A missing source frame would otherwise shift every subsequent chapter.
    for folder in downtown jiading campus frames; do
      count=240; pattern='%04d'
      if [[ "$folder" == frames ]]; then count=720; pattern='%05d'; fi
      for ((i=0; i<count; i++)); do
        printf -v frame "%s/$pattern.jpg" "$folder" "$i"
        [[ -s "$frame" ]] || { echo "Missing $frame" >&2; exit 1; }
      done
    done
    # Native shots bank in 3D. Add a gentle roll to the level street camera.
    roll="rotate='0.04*sin(2*PI*t/5)-0.023*sin(4*PI*t/5)':bilinear=1"
    scale="scale=1280:720:flags=lanczos:out_range=tv:out_color_matrix=bt709,setsar=1,format=yuv420p"
    native="trim=end_frame=240,$scale,eq=contrast=1.065:saturation=1.16:gamma=1.02"
    "$ffmpeg_bin" -loglevel error -y -filter_complex_threads 6 \
      -framerate 24 -i 'downtown/%04d.jpg' -framerate 24 -i 'jiading/%04d.jpg' \
      -framerate 24 -i 'campus/%04d.jpg' -framerate 24 -i 'frames/%05d.jpg' \
      -filter_complex "[0:v]$native[d];[1:v]$native[j];[2:v]$native[c];\
[3:v]trim=end_frame=720,$roll,crop=896:504,$scale[s];[d][j][c][s]concat=n=4:v=1:a=0[v]" \
      -map '[v]' -r 24 -g 24 -an -threads 8 -c:v libx264 -preset slow "${quality[@]}" \
      -force_key_frames 'expr:gte(t,n_forced)' -movflags +faststart \
      -colorspace bt709 -color_primaries bt709 -color_trc bt709 -pix_fmt yuv420p \
      "$destination"
    if [[ "$1" == flight-master ]]; then exit 0; fi
    "$ffmpeg_bin" -loglevel error -y -ss 0.625 -i "$out/flight.mp4" \
      -frames:v 1 -quality 86 "$out/flight.webp"
    for shot in downtown:1.15 jiading:11.25 campus:20.33; do
      "$ffmpeg_bin" -loglevel error -y -ss "${shot#*:}" -i "$out/flight.mp4" \
        -frames:v 1 -vf 'scale=768:432:flags=lanczos' -quality 85 \
        "$site/assets/citynav/${shot%:*}.webp"
    done
    ;;
  *) echo "Choose skills, flight or flight-master" >&2; exit 2 ;;
esac
