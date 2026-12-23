#!/bin/bash

# k3s sometimes crashes right after its start, and only its own log shows why.
# The first crash matters: the later ones can have a different reason.

node=${1:-k3d-kyma-server-0}
log=$(mktemp)
docker logs "$node" > "$log" 2>&1

echo "::group::Start of the $node log ($(wc -l < "$log") lines in total)"
head -n 3000 "$log"
echo "::endgroup::"
echo "Errors of $node:"
grep -E 'level=(error|fatal)|panic' "$log" | head -n 100
