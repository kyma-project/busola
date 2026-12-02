/// <reference types="cypress" />
//
// SSO / OIDC login e2e — SKELETON (spike #5227)
//
// Drives Busola's real OIDC login against a self-hosted Dex IdP in k3d, with an
// OIDC-configured kube-apiserver.
//   tests/integration/fixtures/oidc/README.md
//
// All scenarios are `it.skip` on purpose: this is a skeleton, not a passing
// test. Un-skip and flesh out once the Dex + k3d OIDC infra from
// fixtures/oidc/ is wired up and a `test:oidc` script exists.
import config from '../../config';

// Where Dex serves its login UI. Must match SSO_LOGIN.config.issuerUrl origin
// and the apiserver oidc-issuer-url. See fixtures/oidc/dex.yaml.
const DEX_ORIGIN = 'https://localhost';

const AUTHORIZED_USER = {
  email: 'admin@example.com',
  password: 'password', // TODO: match the bcrypt hash seeded in dex.yaml
};
const UNAUTHORIZED_USER = {
  email: 'noauth@example.com',
  password: 'password',
};

// Helper: perform the cross-origin Dex login leg. Cypress requires the whole
// other-origin interaction to run inside cy.origin(), and args must be
// serializable (passed via { args }).
function loginThroughDex({ email, password }) {
  cy.origin(
    DEX_ORIGIN,
    { args: { email, password } },
    ({ email, password }) => {
      // TODO: adjust selectors to the Dex static-password login form.
      cy.get('input[name="login"]').type(email);
      cy.get('input[name="password"]').type(password, { log: false });
      cy.get('button[type="submit"]').click();
    },
  );
}

context('SSO / OIDC login', () => {
  Cypress.skipAfterFail();

  before(() => {
    cy.handleExceptions();
    // TODO: ensure Busola is served with the SSO_LOGIN config from
    // fixtures/oidc/busola-sso-config.yaml and the OIDC kubeconfig is reachable
    // at /kubeconfig/<id>.
  });

  it.skip('authorized user logs in via Dex and sees authorized resources', () => {
    // 1. Visit Busola; SSO_LOGIN triggers a full-page redirect to Dex.
    cy.visit(`${config.clusterAddress}/?kubeconfigID=oidc`);

    // 2. Complete the login on the Dex origin.
    loginThroughDex(AUTHORIZED_USER);

    // 3. Back on Busola: the id_token is exchanged and the kubeconfigID flow
    //    resumes. Assert we land in the cluster and can read resources the OIDC
    //    identity is authorized for (RBAC "view" from fixtures/oidc/rbac.yaml).
    cy.url().should('match', /overview$/);
    cy.navigateTo('Workloads', 'Pods'); // TODO: pick a resource covered by RBAC
    cy.get('ui5-table, [role="table"]').should('exist');
  });

  it.skip('unauthorized identity surfaces a 403 without a redirect loop', () => {
    cy.visit(`${config.clusterAddress}/?kubeconfigID=oidc`);
    loginThroughDex(UNAUTHORIZED_USER);

    // Login succeeds (valid token) but RBAC denies. Busola should surface the
    // forbidden error, NOT crash or bounce through the login redirect again.
    // TODO: assert on the actual forbidden/error UI Busola renders.
    cy.contains(/forbidden|not authorized|403/i).should('be.visible');
    cy.url().should('not.include', '/dex');
  });

  it.skip('expired token triggers silent renew or a clean reauth redirect', () => {
    // Exercises silentRenewSetup.ts + authRedirectLoopGuard.ts.
    // TODO: seed a short-lived token (Dex token lifetime) or force expiry, then
    // assert the session renews silently OR redirects once to Dex and recovers
    // — and never enters a redirect loop.
  });
});
