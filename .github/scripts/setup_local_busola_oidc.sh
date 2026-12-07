#!/usr/bin/env bash
#
# Set up Busola with OIDC/SSO config for the integration test suite.
# Wraps setup_local_busola.sh, injecting SSO_LOGIN + KUBECONFIG_ID into the
# frontend config, JWT_CHECK_CONFIG into the backend config, and generating
# per-cluster kubeconfig files — all before the build runs.
#
# Prerequisites: gen-certs.sh and create-k3d-oidc.sh must have already run;
# Dex must be deployed and its discovery endpoint reachable.
#
# standard bash error handling
set -o nounset
set -o errexit
set -o pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"

ISSUER_URL="${ISSUER_URL:-https://localhost/dex}"
CLIENT_ID="${CLIENT_ID:-busola}"
DEX_CA="${DEX_CA:-${REPO_ROOT}/tests/integration/fixtures/oidc/dex-ca.pem}"

if [[ ! -f "${DEX_CA}" ]]; then
  echo "ERROR: Dex CA not found at ${DEX_CA}." >&2
  echo "       Run tests/integration/fixtures/oidc/gen-certs.sh first." >&2
  exit 1
fi

# 1. Frontend config: SSO_LOGIN + KUBECONFIG_ID.
#    Written before npm run build so the built asset carries the SSO config.
cat > "${REPO_ROOT}/public/config/config.yaml" <<EOF
config:
  features:
    SSO_LOGIN:
      isEnabled: true
      config:
        issuerUrl: ${ISSUER_URL}
        clientId: ${CLIENT_ID}
        scope: 'openid email groups'
    KUBECONFIG_ID:
      isEnabled: true
      config:
        kubeconfigUrl: /kubeconfig
EOF

# 2. Backend config: JWT_CHECK_CONFIG.
#    Written before the backend starts; backend reads it at startup via loadConfig('./').
#    backend/config/config.yaml may be a broken symlink (points into the
#    unbuilt core-ui/ tree); remove it so we can write a real file.
mkdir -p "${REPO_ROOT}/backend/config"
rm -f "${REPO_ROOT}/backend/config/config.yaml"
cat > "${REPO_ROOT}/backend/config/config.yaml" <<EOF
config:
  features:
    JWT_CHECK_CONFIG:
      isEnabled: true
      config:
        issuer: ${ISSUER_URL}
        jwksUri: ${ISSUER_URL}/keys
        clientId: ${CLIENT_ID}
EOF

# 3. Generate per-cluster kubeconfig files from the live k3d cluster.
#    Written before the build so they end up in build/kubeconfig/ ->
#    backend/core-ui/kubeconfig/ and are served as static files at /kubeconfig/*.
# k3d advertises 0.0.0.0 as the bind address; replace with 127.0.0.1 for outbound connections.
KUBE_API=$(kubectl config view --minify -o jsonpath='{.clusters[0].cluster.server}' | sed 's|0\.0\.0\.0|127.0.0.1|g')
KUBE_CA_DATA=$(kubectl config view --minify --raw -o jsonpath='{.clusters[0].cluster.certificate-authority-data}')

# oidc: audience matches JWT_CHECK_CONFIG.clientId -> accepted by backend
cat > "${REPO_ROOT}/public/kubeconfig/oidc" <<EOF
apiVersion: v1
kind: Config
current-context: oidc-k3d
clusters:
  - name: oidc-k3d
    cluster:
      server: ${KUBE_API}
      certificate-authority-data: ${KUBE_CA_DATA}
contexts:
  - name: oidc-k3d
    context:
      cluster: oidc-k3d
      user: oidc-user
users:
  - name: oidc-user
    user:
      exec:
        apiVersion: client.authentication.k8s.io/v1beta1
        command: kubectl
        args:
          - oidc-login
          - get-token
          - --oidc-issuer-url=${ISSUER_URL}
          - --oidc-client-id=${CLIENT_ID}
          - --oidc-extra-scope=email
          - --oidc-extra-scope=groups
          - --grant-type=auto
EOF

# oidc-badaud: audience is busola-badaud -> rejected by backend JWT_CHECK_CONFIG
# (which expects aud=busola). Drives redirect-loop-guard scenarios 4 + 5.
cat > "${REPO_ROOT}/public/kubeconfig/oidc-badaud" <<EOF
apiVersion: v1
kind: Config
current-context: oidc-k3d
clusters:
  - name: oidc-k3d
    cluster:
      server: ${KUBE_API}
      certificate-authority-data: ${KUBE_CA_DATA}
contexts:
  - name: oidc-k3d
    context:
      cluster: oidc-k3d
      user: oidc-user
users:
  - name: oidc-user
    user:
      exec:
        apiVersion: client.authentication.k8s.io/v1beta1
        command: kubectl
        args:
          - oidc-login
          - get-token
          - --oidc-issuer-url=${ISSUER_URL}
          - --oidc-client-id=${CLIENT_ID}-badaud
          - --oidc-extra-scope=email
          - --oidc-extra-scope=groups
          - --grant-type=auto
EOF

# 4. Trust the Dex CA for Node.js so jwks-rsa can fetch public keys from
#    Dex's self-signed HTTPS endpoint when the backend validates JWT tokens.
export NODE_EXTRA_CA_CERTS="${DEX_CA}"

# 5. Allow the backend to reach the k3d API server at a private IP.
export ALLOW_PRIVATE_IPS=true

echo "OIDC config injected. Starting Busola..."
"${SCRIPT_DIR}/setup_local_busola.sh"
