#!/bin/sh
# sheet.sh <dir> <out.jpg> <width> view...   rows of now | made | photo
d=$1; o=$2; w=$3; shift 3; a=""
for v in "$@"; do a="$a $d/$v-now.png $d/$v-made.png $d/$v-photo.png"; done
montage $a -tile 3x -geometry ${w}x+3+3 -background '#222' "$o"
