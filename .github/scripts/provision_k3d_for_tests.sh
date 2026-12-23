#!/usr/bin/env bash

# Provision the cluster used by integration and Lighthouse tests.
set -o nounset
set -o errexit
set -o pipefail

# Pinned Linux amd64 release for the GitHub-hosted ubuntu-latest runners.
K3D_VERSION=v5.8.3
K3D_SHA256=dbaa79a76ace7f4ca230a1ff41dc7d8a5036a8ad0309e9c54f9bf3836dbe853e
K3D_BINARY=$(mktemp)
trap 'rm -f "$K3D_BINARY"' EXIT

curl --fail --silent --show-error --location --retry 3 \
  "https://github.com/k3d-io/k3d/releases/download/${K3D_VERSION}/k3d-linux-amd64" \
  --output "$K3D_BINARY"
printf '%s  %s\n' "$K3D_SHA256" "$K3D_BINARY" | sha256sum --check
sudo install -m 0755 "$K3D_BINARY" /usr/local/bin/k3d

# k3s needs this module. When it gets loaded while the cluster starts, the kernel can lock up
# and freeze the machine: https://github.com/kubernetes/kubernetes/issues/145109
sudo modprobe br_netfilter

k3d cluster create k3dCluster \
  --agents 1 \
  --wait
kubectl wait --for=condition=Ready nodes --all --timeout=120s
