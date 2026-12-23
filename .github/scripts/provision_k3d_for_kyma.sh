#!/bin/bash

# Creates K3d with container registry on port 5000.

set -o nounset  # treat unset variables as an error and exit immediately.
set -o errexit  # exit immediately when a command fails.
set -E          # needs to be set if we want the ERR trap
set -o pipefail # prevents errors in a pipeline from being masked

trap '"$(dirname "$0")/show_k3s_log.sh"' ERR

echo "Provisioning k3d cluster for Kyma"
# k3s needs this module. When it gets loaded while the cluster starts, the kernel can lock up
# and freeze the machine: https://github.com/kubernetes/kubernetes/issues/145109
sudo modprobe br_netfilter

k3d registry create kyma-registry.localhost --port 5000

# kyma alpha deploy command expects a cluster with an internal k3d registry, so we provide one
# without a rollback, because it would delete the log of the crashed node
# k3s 1.35.5, the default of k3d 5.9.0, can crash at startup: https://github.com/k3s-io/k3s/pull/14201
k3d cluster create kyma --image rancher/k3s:v1.35.12-k3s1 --no-rollback --kubeconfig-switch-context --registry-use k3d-kyma-registry.localhost:5000
