#!/bin/bash
# film.sh PYTHON BUILD_DIR OUT_DIR SCALE SPP SECONDS    The whole film, one process for each case, every second frame first. Stop it and start it again: finished frames are kept.
cd "$(dirname "$0")/src"; export BD=$2 PYTHONDONTWRITEBYTECODE=1; END=$(($(date +%s) + $6)); mkdir -p $3; rm -f $3/*.exr $3/*.part.png
one() { for q in $1 $(($1 + 1)); do L=$((END - $(date +%s))); [ $L -gt 60 ] && nice -n 15 timeout $L $4 -W ignore shoot.py $5 $q-$2/2 $7 $6 $8 >> $8/log_$1.txt 2>&1; done; }
for c in "0 413" "414 761" "762 1121" "1122 1571"; do one $c x $1 $2 $4 $5 $3 & done; wait
echo "$(ls $3/p*.png | wc -l) of 1572"; grep -h "Error" $3/log_*.txt | tail -3
