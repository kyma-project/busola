# OIDC / SSO e2e tests — PoC

Proof-of-concept infrastructure for end-to-end testing Busola's SSO / OIDC login
flow against a self-hosted **Dex** IdP in **k3d**, with an OIDC-configured
kube-apiserver.

> **Status: review-ready PoC, not yet verified green.** These files extend the
> spike #5227 skeleton to model **multi-method coexistence** (SSO_LOGIN +
> cluster OIDC + JWT_CHECK_CONFIG) — the configuration in which the silent
> redirect-loop bugs appear. They are NOT wired into any default test run. See
> [`SPIKE-5227.md`](./SPIKE-5227.md) for the recommendation and rationale.

## Files

| File                     | Purpose                                                                     |
| ------------------------ | --------------------------------------------------------------------------- |
| `SPIKE-5227.md`          | The spike recommendation: the real problem, approach, scenarios, risks.     |
| `dex.yaml`               | Dex IdP: Deployment + Service + Ingress + ConfigMap, static-password users. |
| `rbac.yaml`              | ClusterRoleBindings mapping the OIDC identity/group to cluster view rights. |
| `busola-sso-config.yaml` | Busola config: SSO_LOGIN **+** cluster OIDC kubeconfig **+** JWT_CHECK.     |
| `gen-certs.sh`           | Generates `dex-ca.pem` + the `dex-tls` secret the apiserver must trust.     |
| `create-k3d-oidc.sh`     | Creates a k3d cluster whose apiserver trusts Dex as an OIDC issuer.         |

The specs live in [`../../tests/oidc/`](../../tests/oidc/):

| Spec                              | Scenarios                                              |
| --------------------------------- | ------------------------------------------------------ |
| `test-sso-oidc-login.spec.js`     | Happy login; unauthorized 403 without a loop.          |
| `test-redirect-loop-race.spec.js` | SSO→cluster handoff; loop-guard trip; recovery; renew. |

## De-risk FIRST (do this before Cypress)

The highest-risk unknown is whether the apiserver accepts a Dex-minted token at
all. Prove it with raw `kubectl` before investing in the browser suite:

```bash
./gen-certs.sh                 # dex-ca.pem + dex-tls.yaml (secret manifest)
./create-k3d-oidc.sh           # k3d cluster with OIDC apiserver args
kubectl apply -f dex-tls.yaml -f dex.yaml -f rbac.yaml
kubectl -n dex rollout status deploy/dex --timeout=120s
curl -sk https://localhost/dex/.well-known/openid-configuration   # discovery live?

# Mint an id_token for admin@example.com from Dex, then:
kubectl --token="<id_token>" auth can-i list pods     # expect: yes (RBAC "view")
```

If that round-trip works, the whole approach is validated and the estimate in
`SPIKE-5227.md` is firm.

## Full local flow (once de-risked)

```bash
# 1. Certs + cluster + IdP + authz
./gen-certs.sh
./create-k3d-oidc.sh
kubectl apply -f dex-tls.yaml -f dex.yaml -f rbac.yaml
kubectl -n dex rollout status deploy/dex --timeout=120s

# 2. Start Busola serving busola-sso-config.yaml (SSO_LOGIN enabled)
#    analogously to .github/scripts/setup_local_busola.sh

# 3. Run the suite
cd ../../..        # tests/integration
npm run test:oidc
```

## Key decisions (see SPIKE-5227.md for rationale)

- Dex static-password connector → hermetic CI, no external directory.
- One issuer URL (`https://localhost/dex`) shared by apiserver (`oidc-issuer-url`),
  backend (`JWT_CHECK_CONFIG`), and browser (`SSO_LOGIN.authority`).
- Single OIDC client (`busola`) so SSO and cluster tokens share an audience and
  pass `JWT_CHECK_CONFIG`. The mismatched-client case is a documented follow-up.
- Separate k3d cluster + separate CI workflow so apiserver OIDC flags cannot
  destabilize the existing `test:cluster` suite.
