#!/usr/bin/env bash
# GitHub drops the logs of a frozen machine, so the data is uploaded while the job runs.
here=$(cd "$(dirname "$0")" && pwd)
export STATE_DIR=/dev/shm/machine-state # in memory, still works when the disk hangs
mkdir -p "$STATE_DIR"

sudo -n dmesg --follow --time-format iso > "$STATE_DIR/kernel.log" 2>&1 &
sudo -n dmesg --follow --level emerg,alert,crit,err,warn > "$STATE_DIR/kernel-warnings.log" 2>&1 &

while :; do
  bash "$here/state.sh" >> "$STATE_DIR/history.log" 2>&1
  sleep 5
done &

n=100
while sleep 30; do
  n=$((n + 1))
  timeout -k 5 60 env INPUT_NAME="machine-state-$GITHUB_JOB-$n" INPUT_PATH="$STATE_DIR/*.log" \
    INPUT_IF-NO-FILES-FOUND=warn INPUT_RETENTION-DAYS=5 INPUT_COMPRESSION-LEVEL=6 \
    INPUT_OVERWRITE=false INPUT_INCLUDE-HIDDEN-FILES=false INPUT_ARCHIVE=true \
    GITHUB_OUTPUT=/dev/null "$NODE" "$UPLOAD_SCRIPT" 2>&1 |
    grep -v '^::' >> "$STATE_DIR/upload.log" & # debug lines contain upload links
  # not waiting: a stuck upload must not hold up the next one
done
