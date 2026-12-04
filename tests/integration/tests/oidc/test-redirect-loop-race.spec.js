/// <reference types="cypress" />
//
// SSO / OIDC redirect-loop race — PoC (spike #5227)
//
// These are the REGRESSION scenarios for the bug class this spike exists for:
// a race between Busola's auth mechanisms (SSO_LOGIN, cluster OIDC,
// JWT_CHECK_CONFIG) that silently drives login into an infinite redirect loop.
//
// The happy path alone does NOT reproduce these — they are about coexistence
// and timing. Each scenario FORCES its condition deterministically rather than
// hoping to hit a race window (a race test that passes by luck is worse than no
// test). See fixtures/oidc/SPIKE-5227.md.
//
// e2e-ability note (be honest about what a browser test can reliably do):
//   - SSO->cluster handoff ............. cleanly e2e-able.          [enabled]
//   - loop-guard trips on rejection .... e2e-able via misconfig.    [enabled]
//   - clean recovery after stop ........ e2e-able.                  [enabled]
//   - silent renew of short token ...... timing-sensitive; e2e-able with the
//     2m Dex idToken TTL, but flaky-prone — consider a guard unit test too.
//                                                                   [it.skip]
//
// NOT verified green: requires a live k3d + Dex + generated TLS.
import config from '../../config';

const DEX_ORIGIN = 'https://localhost';

// Must match src/state/utils/authRedirectLoopGuard.ts.
const AUTH_REDIRECT_STORAGE_KEY = 'busola.auth-redirect-timestamps';
const MAX_REDIRECTS_IN_WINDOW = 3;

const AUTHORIZED_USER = {
  email: 'admin@example.com',
  password: 'password',
};

function loginThroughDex({ email, password }) {
  cy.origin(
    DEX_ORIGIN,
    { args: { email, password } },
    ({ email, password }) => {
      cy.get('input[name="login"]').type(email);
      cy.get('input[name="password"]').type(password, { log: false });
      cy.get('button[type="submit"]').click();
    },
  );
}

// Read the redirect-timestamp counter the loop guard persists in sessionStorage.
function readRedirectCount() {
  return cy.window().then((win) => {
    try {
      const raw = win.sessionStorage.getItem(AUTH_REDIRECT_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.length : 0;
    } catch {
      return 0;
    }
  });
}

context('SSO / OIDC redirect-loop race', () => {
  Cypress.skipAfterFail();

  beforeEach(() => {
    cy.handleExceptions();
  });

  // Scenario 3 — SSO_LOGIN and a kubeconfigID cluster OIDC login are both
  // active. ssoDataAtom must finish the SSO leg, strip the callback params,
  // restore kubeconfigID, and let the cluster login resume EXACTLY ONCE. A
  // regression here is the classic double-redirect.
  it('SSO + cluster OIDC: handoff resumes the cluster login exactly once', () => {
    cy.visit(`${config.clusterAddress}/?kubeconfigID=oidc`);
    loginThroughDex(AUTHORIZED_USER);

    // Lands in the cluster...
    cy.url({ timeout: 30000 }).should('match', /overview$/);
    // ...and the loop guard never counted more than one hand-off redirect.
    readRedirectCount().should('be.lte', 1);
  });

  // Scenario 4 — force repeated token rejection so the guard's 3-in-60s limit
  // trips. Driven deterministically by pointing at a cluster whose token the
  // apiserver rejects (kubeconfigID "oidc-badaud": client/audience the apiserver
  // is NOT configured to accept). Busola must STOP and show the failure, not
  // bounce forever.
  it('loop guard trips on repeated rejection instead of looping forever', () => {
    cy.visit(`${config.clusterAddress}/?kubeconfigID=oidc-badaud`);
    loginThroughDex(AUTHORIZED_USER);

    // The failure UI appears (ssoLoginStopped / notifyLoginFailure path).
    cy.contains(/session|login|expired|not renewed|not authorized/i, {
      timeout: 40000,
    }).should('be.visible');

    // And the guard capped the redirects — it did NOT loop unbounded.
    readRedirectCount().should('be.lte', MAX_REDIRECTS_IN_WINDOW);
  });

  // Scenario 5 — from the stopped state, the retry (prompt: 'login') recovers.
  // It resets the guard and forces a fresh IdP login rather than reusing a stale
  // session that would bounce straight back into the loop.
  it('retry after a stopped login recovers without re-looping', () => {
    cy.visit(`${config.clusterAddress}/?kubeconfigID=oidc-badaud`);
    loginThroughDex(AUTHORIZED_USER);
    cy.contains(/session|login|expired|not renewed|not authorized/i, {
      timeout: 40000,
    }).should('be.visible');

    // Trigger the retry action from the failure notification.
    cy.contains('button', /retry|try again|log in/i).click();

    // A single clean redirect back to Dex (prompt=login), not an immediate loop.
    cy.origin(DEX_ORIGIN, () => {
      cy.url().should('include', 'prompt=login');
    });
  });

  // Scenario 6 — a short-lived Dex token (idTokens: 2m in dex.yaml) should renew
  // SILENTLY via silentRenewSetup.ts, keeping the session alive without a full
  // re-login redirect. Timing-sensitive; kept skipped pending a stable way to
  // await the renewal. A guard-level unit test may be the better home for this.
  it.skip('short-lived token renews silently without a re-login redirect', () => {
    cy.visit(`${config.clusterAddress}/?kubeconfigID=oidc`);
    loginThroughDex(AUTHORIZED_USER);
    cy.url({ timeout: 30000 }).should('match', /overview$/);

    const before = Date.now();
    // Wait past the 2m idToken TTL, then assert we are still in the cluster and
    // never bounced to Dex (silent renew, not a redirect).
    cy.wait(130000);
    cy.url().should('match', /overview$/);
    cy.url().should('not.include', '/dex');
    readRedirectCount().should('eq', 0);
    cy.log(
      `session survived ${(Date.now() - before) / 1000}s without re-login`,
    );
  });
});
