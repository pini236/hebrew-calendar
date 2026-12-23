#!/bin/sh
# Renders every shot of the film. Slow camera moves are rendered every few frames; comp.py fills the rest in.
# PROMO_WORK=<work folder> PY=<python with bpy> sh render.sh
cd "$(dirname "$0")"
r() { "${PY:-python3}" scene.py --shot "$1" --frames "$2" 2>&1 | grep -E "Error|Traceback" ; echo "$1 $(date +%T)"; }
for s in s5a s5b s5c s5d; do r $s 0-75:5; done
r s4 0-150:5
r s2 0-150:5
r s7 0-210:3
r s1 0-30:6,34-80,82-88:2,90-150:6
r s3 0-105:3,108-138,141-150:3
r s6 0-120:4
r s8 0-120:12
