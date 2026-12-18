/// <reference types="cypress" />
//
// SSO / OIDC login e2e — PoC (spike #5227)
//
// Drives Busola's real OIDC login against a self-hosted Dex IdP in k3d, with an
// OIDC-configured kube-apiserver. This spec covers the happy path and the
// unauthorized (403) path.
//
// NOT verified green: requires a live k3d + Dex + generated TLS (see
// fixtures/oidc/README.md). Scenarios are enabled (not it.skip) so the suite is
// runnable as soon as the infra is stood up; adjust selectors/URLs to the real
// environment on first run.
import config from '../../config';

// Where Dex serves its login UI. Must match SSO_LOGIN.config.issuerUrl origin
// and the apiserver oidc-issuer-url. See fixtures/oidc/dex.yaml.
const DEX_ORIGIN = 'https://localhost';

const AUTHORIZED_USER = {
  email: 'admin@example.com',
  password: 'password', // must match the bcrypt hash seeded in dex.yaml
};
const UNAUTHORIZED_USER = {
  email: 'noauth@example.com',
  password: 'password',
};

// Perform the cross-origin Dex login leg. Cypress requires the whole
// other-origin interaction to run inside cy.origin(), and args must be
// serializable (passed via { args }).
//
// Resilience: testIsolation is false globally (see cypress.config.js), so each
// test's beforeEach clears all browser state to guarantee Dex shows its login
// form rather than silently reusing a prior session and auto-redirecting (which
// detaches the form mid-type). We still `should('be.visible')` before typing so
// the field is attached and stable.
function loginThroughDex({ email, password }) {
  cy.origin(
    DEX_ORIGIN,
    { args: { email, password } },
    ({ email, password }) => {
      // Dex static-password connector login form.
      cy.get('input[name="login"]', { timeout: 15000 })
        .should('be.visible')
        .clear()
        .type(email);
      cy.get('input[name="password"]').clear().type(password, { log: false });
      cy.get('button[type="submit"]').click();
    },
  );
}

context('SSO / OIDC login', () => {
  Cypress.skipAfterFail();

  beforeEach(() => {
    cy.handleExceptions();
    // testIsolation:false keeps cookies/storage across tests. Clear everything
    // (all origins) so each test starts with no Dex session and a clean Busola.
    // Busola must be served with the SSO_LOGIN config from
    // fixtures/oidc/busola-sso-config.yaml and the OIDC kubeconfig reachable at
    // /kubeconfig/oidc. See fixtures/oidc/README.md for the local flow.
    cy.clearAllCookies();
    cy.clearAllLocalStorage();
    cy.clearAllSessionStorage();
  });

  it('authorized user logs in via Dex and sees authorized resources', () => {
    // 1. Visit Busola; SSO_LOGIN triggers a full-page redirect to Dex.
    cy.visit(`${config.clusterAddress}/?kubeconfigID=oidc`);

    // 2. Complete the login on the Dex origin.
    loginThroughDex(AUTHORIZED_USER);

    // 3. Back on Busola: the id_token is exchanged, the kubeconfigID flow
    //    resumes, and we land in the cluster. We read a cluster-scoped resource
    //    the OIDC identity is authorized for (RBAC "view" from
    //    fixtures/oidc/rbac.yaml). "Workloads"/Pods is namespace-scoped and is
    //    NOT in the cluster-overview nav, so assert on "Namespaces" instead.
    cy.url({ timeout: 30000 }).should('match', /overview$/);
    cy.navigateTo('Namespaces');
    cy.get('ui5-table, [role="table"]').should('exist');
  });

  it('unauthorized identity surfaces a 403 without a redirect loop', () => {
    cy.visit(`${config.clusterAddress}/?kubeconfigID=oidc`);
    loginThroughDex(UNAUTHORIZED_USER);

    // Login succeeds (valid token) but RBAC denies. Busola should surface the
    // forbidden error, NOT crash or bounce back through the login redirect.
    cy.contains(/forbidden|not authorized|403/i, { timeout: 30000 }).should(
      'be.visible',
    );
    cy.url().should('not.include', '/dex');
  });
});
