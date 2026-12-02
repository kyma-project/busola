# OIDC / SSO e2e test skeleton

Skeleton infrastructure for end-to-end testing Busola's SSO / OIDC login flow
against a self-hosted Dex IdP in k3d, with an OIDC-configured kube-apiserver.

> **Status: skeleton only.** These files are illustrative starting points
> produced by the spike for issue #5227. They are NOT wired into any default
> test run and are not expected to pass as-is.

## Files

| File                     | Purpose                                                                     |
| ------------------------ | --------------------------------------------------------------------------- |
| `dex.yaml`               | Dex IdP: Deployment + Service + ConfigMap with a static-password connector. |
| `rbac.yaml`              | ClusterRoleBindings mapping the OIDC identity/group to cluster view rights. |
| `busola-sso-config.yaml` | Busola `SSO_LOGIN` feature config + example OIDC kubeconfig.                |
| `create-k3d-oidc.sh`     | Creates a k3d cluster whose apiserver trusts Dex as an OIDC issuer.         |

## Intended local flow (once implemented)

```bash
# 1. Create a k3d cluster with OIDC apiserver args
./create-k3d-oidc.sh

# 2. Deploy the IdP and authz fixtures
kubectl apply -f dex.yaml
kubectl apply -f rbac.yaml

# 3. Wait for Dex discovery to be live
curl -sk https://localhost/dex/.well-known/openid-configuration

# 4. Point Busola at the SSO config, then run the spec
cd ../../..        # tests/integration
npm run test:oidc  # script to be added alongside the real implementation
```

## Key decisions (see design doc for rationale)

- Dex static-password connector → no external user directory, hermetic CI.
- Single loadbalancer issuer URL (`https://localhost/dex`) used by both the
  apiserver (`oidc-issuer-url`) and the browser (`authority`) so the issuer
  resolves identically on both sides.
- Separate k3d cluster + separate CI workflow so apiserver OIDC flags cannot
  destabilize the existing `test:cluster` suite.
