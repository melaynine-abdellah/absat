#!/bin/sh
# Cuts the recorded tour into the README's clips and GIFs.
# Usage: ./cut.sh <tour.mp4 or .webm>   (segment times come from vid/marks.json; edit them below if you re-record)
set -eu
cd "$(dirname "$0")"
IN=${1:?give the recorded video}
mkdir -p videos ../docs/assets/previews
clip() { ffmpeg -y -loglevel error -ss "$2" -to "$3" -i "$IN" -c:v libx264 -crf 24 -preset slow -pix_fmt yuv420p -an -movflags +faststart "videos/$1.mp4"; }
gif() { ffmpeg -y -loglevel error -ss "$2" -to "$3" -i "$IN" -vf "fps=${5:-10},scale=$4:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle" "../docs/assets/previews/$1.gif"; }
ffmpeg -y -loglevel error -i "$IN" -c:v libx264 -crf 24 -preset slow -pix_fmt yuv420p -an -movflags +faststart videos/tour.mp4
clip landing 0 21.07;          gif landing 0 10 640 8
clip workspace 21.07 26.34;    gif workspace 21.07 26.34 560
clip studios 26.34 35.61;      gif studios 26.34 35.61 560
clip transcription 35.61 38.6; gif transcription 35.61 38.6 560
