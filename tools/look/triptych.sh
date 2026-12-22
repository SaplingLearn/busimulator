#!/bin/sh
# triptych.sh <dir of shots> <outdir> view...   one JPEG a view, now | made | photo, under 700 kB
d=$1; o=$2; shift 2; mkdir -p "$o"
for v in "$@"; do
  montage -font DejaVu-Sans -pointsize 26 -fill white -background '#1b1b1b' \
    -label 'now' "$d/$v-now.png" -label 'made (no photos)' "$d/$v-made.png" -label 'photo (CC0 materials)' "$d/$v-photo.png" \
    -tile 3x1 -geometry 1280x720+4+4 "$d/$v-tri.png"
  convert "$d/$v-tri.png" -sampling-factor 4:2:0 -define jpeg:extent=690kb "$o/$v.jpg"; rm "$d/$v-tri.png"
done
