#!/usr/bin/env bash
# Prints one line with the state of the machine. It must not hang itself, so everything
# that can block runs in the background and counts as HUNG after 8 seconds.
# With --output a short version becomes the step output "state".
STATE_DIR=${STATE_DIR:-/dev/shm/machine-state}
tmp=$STATE_DIR/probe-$$
mkdir -p "$tmp"

probe() {
  local name=$1
  shift
  {
    local start=${EPOCHREALTIME/[.,]/} out
    if out=$(timeout -k 1 15 "$@" 2>/dev/null); then out="ok ${out%%[[:space:]]*}"; else out="FAILED($?)"; fi
    echo "$out $(((${EPOCHREALTIME/[.,]/} - start) / 1000))ms" > "$tmp/$name.new"
    mv "$tmp/$name.new" "$tmp/$name"
  } > /dev/null 2>&1 &
}

host=${ACTIONS_RESULTS_URL:-https://github.com}
host=${host#https://}
host=${host%%/*}
probes=(dns connect diskread diskwrite diskfree node docker cluster)
probe dns getent ahostsv4 "$host"
probe connect curl -s -o /dev/null -m 7 "https://$host"
probe diskread dd if="$(type -P bash)" of=/dev/null bs=64k count=4 iflag=direct
probe diskwrite dd if=/dev/zero of="${RUNNER_TEMP:-/tmp}/probe-$$" bs=4k count=1 conv=fsync
probe diskfree bash -c "df --output=avail -BG / | tail -1 | tr -d ' '"
probe node node --version
probe docker docker info --format '{{.ContainersRunning}}'
probe cluster kubectl get --raw /readyz --request-timeout 7s

for _ in {1..80}; do
  done_count=0
  for p in "${probes[@]}"; do [ -e "$tmp/$p" ] && done_count=$((done_count + 1)); done
  [ "$done_count" = "${#probes[@]}" ] && break
  read -rt 0.1 <> <(:)
done

while read -r key value _; do
  case $key in
    MemTotal:) total=$((value / 1024)) ;;
    MemAvailable:) available=$((value / 1024)) ;;
  esac
done < /proc/meminfo
read -r load _ < /proc/loadavg
stall=""
for r in cpu io memory; do
  read -r _ avg _ < "/proc/pressure/$r" && stall+=" $r ${avg#avg10=}%"
done 2> /dev/null
read -r connections < /proc/sys/net/netfilter/nf_conntrack_count || connections="?"
read -r max_connections < /proc/sys/net/netfilter/nf_conntrack_max || max_connections="?"

# only process names: arguments could contain tokens, except those of modprobe
blocked=""
biggest=0
for stat in /proc/[0-9]*/stat; do
  read -r line < "$stat" || continue
  name=${line#*(}
  name=${name%)*}
  read -ra f <<< "${line##*) }"
  [ "${f[0]}" = D ] && blocked+=" $name"
  [ "${f[0]} $name" = "D modprobe" ] && mapfile -d "" -t args < "${stat%stat}cmdline" && blocked+="(${args[*]:1})"
  [ "${f[21]:-0}" -gt "$biggest" ] && biggest=${f[21]} biggest_name=$name
done 2> /dev/null

result=""
problems=""
for p in "${probes[@]}"; do
  if [ -e "$tmp/$p" ]; then read -r r < "$tmp/$p"; else r=HUNG; fi
  result+=", $p $r"
  [[ $r == ok* ]] || problems+=" $p $r"
done
result=${result//ok /}

warning=""
if [ -e "$STATE_DIR/kernel-warnings.log" ]; then
  while read -r line; do warning=$line; done < "$STATE_DIR/kernel-warnings.log"
fi

printf '%(%T)T mem free %s/%sMB, load %s, stalled%s%s, connections %s/%s, biggest %s %sMB, blocked:%s, kernel: %s\n' \
  -1 "$available" "$total" "$load" "$stall" "$result" "$connections" "$max_connections" \
  "$biggest_name" "$((biggest * 4 / 1024))" "${blocked:- none}" "${warning:0:150}"
if [ "$1" = --output ]; then
  echo "state=problems:${problems:- none}, mem free $available/${total}MB, load $load, stalled$stall, blocked:${blocked:- none}, kernel: ${warning:0:100}" >> "$GITHUB_OUTPUT"
fi
[ "$result" = "${result/HUNG/}" ] && rm -rf "$tmp" "${RUNNER_TEMP:-/tmp}/probe-$$"
exit 0
