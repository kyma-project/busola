#!/usr/bin/env bash
#
# Set up Busola with OIDC/SSO config for the integration test suite.
# Wraps setup_local_busola.sh. Activates the "oidc" environment overlay
# (ENVIRONMENT=oidc) so SSO_LOGIN + JWT_CHECK_CONFIG load WITHOUT mutating the
# tracked default configs — the other suites stay on the default (non-SSO)
# config. The frontend overlay is generated here (public/environments is
# gitignored, like dev/prod/stage); the backend overlay is committed at
# backend/environments/oidc/config.yaml. Per-cluster kubeconfigs are generated
# from the live k3d cluster — all before the build runs.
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

# 1. Frontend config overlay: SSO_LOGIN + KUBECONFIG_ID.
#    Written to the "oidc" environment dir (NOT the tracked default
#    public/config/config.yaml, which stays {} so other suites are unaffected).
#    public/environments is gitignored, so this is a generated file like
#    dev/prod/stage. Written before npm run build so Vite bundles it into
#    build/environments/oidc/config/config.yaml, served at that path, and
#    loaded only when active.env sets ENVIRONMENT=oidc.
mkdir -p "${REPO_ROOT}/public/environments/oidc/config"
cat > "${REPO_ROOT}/public/environments/oidc/config/config.yaml" <<EOF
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

# 2. Backend config overlay (JWT_CHECK_CONFIG) is committed at
#    backend/environments/oidc/config.yaml and loaded by loadConfig('./') only
#    when ENVIRONMENT=oidc, so nothing needs to be written here. The tracked
#    backend/config/config.yaml default symlink is left untouched.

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

# 6. Activate the "oidc" environment overlay. backend/index.js writes this into
#    active.env for the frontend, and backend loadConfig('./') merges
#    backend/environments/oidc/config.yaml — a single switch drives both layers.
export ENVIRONMENT=oidc

echo "OIDC environment activated (ENVIRONMENT=oidc). Starting Busola..."
"${SCRIPT_DIR}/setup_local_busola.sh"
