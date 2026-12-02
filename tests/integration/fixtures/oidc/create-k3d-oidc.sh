#!/usr/bin/env bash
#
# Create a k3d cluster whose kube-apiserver trusts Dex as an OIDC issuer.
# SKELETON for spike #5227
#
# This is the HIGHEST-RISK step of the implementation: apiserver OIDC args, CA
# trust, and an issuer URL that resolves identically inside the cluster and from
# the browser. De-risk this first with raw `kubectl` + an OIDC token before
# touching Cypress.
#
# standard bash error handling
set -o nounset
set -o errexit
set -o pipefail

CLUSTER_NAME="${CLUSTER_NAME:-busola-oidc}"
ISSUER_URL="${ISSUER_URL:-https://localhost/dex}"
CLIENT_ID="${CLIENT_ID:-busola}"

# The apiserver must trust Dex's TLS cert. Provide a CA file that signed the
# cert Dex serves (see dex.yaml -> secret/dex-tls). This CA file is mounted into
# the k3d server node and referenced via --oidc-ca-file.
#   TODO: generate dex-tls + dex-ca.pem (e.g. with cfssl/openssl/mkcert) and set:
OIDC_CA_HOST_PATH="${OIDC_CA_HOST_PATH:-$(pwd)/dex-ca.pem}"
OIDC_CA_NODE_PATH="/etc/ssl/dex-ca.pem"

if [[ ! -f "${OIDC_CA_HOST_PATH}" ]]; then
  echo "WARNING: CA file not found at ${OIDC_CA_HOST_PATH}." >&2
  echo "         The apiserver will not trust Dex until this exists." >&2
fi

k3d cluster create "${CLUSTER_NAME}" \
  --agents 1 \
  --port "80:80@loadbalancer" \
  --port "443:443@loadbalancer" \
  --volume "${OIDC_CA_HOST_PATH}:${OIDC_CA_NODE_PATH}@server:0" \
  --k3s-arg "--kube-apiserver-arg=oidc-issuer-url=${ISSUER_URL}@server:0" \
  --k3s-arg "--kube-apiserver-arg=oidc-client-id=${CLIENT_ID}@server:0" \
  --k3s-arg "--kube-apiserver-arg=oidc-ca-file=${OIDC_CA_NODE_PATH}@server:0" \
  --k3s-arg "--kube-apiserver-arg=oidc-username-claim=email@server:0" \
  --k3s-arg "--kube-apiserver-arg=oidc-username-prefix=oidc:@server:0" \
  --k3s-arg "--kube-apiserver-arg=oidc-groups-claim=groups@server:0" \
  --k3s-arg "--kube-apiserver-arg=oidc-groups-prefix=oidc:@server:0" \
  --wait

echo "Cluster '${CLUSTER_NAME}' created with OIDC issuer ${ISSUER_URL}."
echo "Next: kubectl apply -f dex.yaml && kubectl apply -f rbac.yaml"
