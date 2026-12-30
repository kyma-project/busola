import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { createElement, PropsWithChildren } from 'react';
import { MemoryRouter } from 'react-router';
import { Provider, createStore } from 'jotai';
import { authDataAtom } from 'state/authDataAtom';
import { clusterAtom } from 'state/clusterAtom';
import { configurationAtom } from 'state/configuration/configurationAtom';
import {
  isAuthRedirectLoop,
  isReauthRedirectPending,
  registerAuthRedirect,
  resetReauthRedirectClaim,
  tryClaimReauthRedirect,
} from 'state/utils/authRedirectLoopGuard';
import { openapiAtom } from 'state/openapi/openapiAtom';
import { useResourceSchemas } from './useResourceSchemas';

const { reauthMock, notifyError } = vi.hoisted(() => ({
  reauthMock: vi.fn(),
  notifyError: vi.fn(),
}));

vi.mock('shared/contexts/NotificationContext', () => ({
  useNotification: () => ({ notifyError }),
}));

vi.mock('state/useReauthenticate', () => ({
  useReauthenticate: () => reauthMock,
}));

vi.mock('./resourceSchemaWorkerApi', () => ({
  addWorkerErrorListener: vi.fn(),
  addWorkerListener: vi.fn(),
  sendWorkerMessage: vi.fn(),
  terminateWorker: vi.fn(),
}));

vi.mock('hooks/useUrl', () => ({ useUrl: () => ({ cluster: 'foo' }) }));

vi.mock('state/utils/getClustersInfo', () => ({
  useClustersInfo: () => ({ currentCluster: null }),
}));

vi.mock('state/useLoginFailureNotification', () => ({
  useNotifyLoginFailure: () => vi.fn(),
}));

// openapiAtom is a loadable derived atom, use a plain atom so we can set state.
vi.mock('state/openapi/openapiAtom', async () => {
  const { atom: jotaiAtom } = await import('jotai');
  return { openapiAtom: jotaiAtom<any>({ state: 'hasData', data: {} }) };
});

function makeWrapper() {
  const store = createStore();
  store.set(configurationAtom, {
    features: { SSO_LOGIN: { isEnabled: false } },
  } as any);
  store.set(authDataAtom, { token: 'jwt' } as any);
  store.set(clusterAtom, { name: 'foo', contextName: 'foo' } as any);
  const Wrapper = ({ children }: PropsWithChildren) =>
    createElement(
      MemoryRouter,
      { initialEntries: ['/cluster/foo'] },
      createElement(Provider, { store }, children),
    );
  Wrapper.displayName = 'TestWrapper';
  return { Wrapper, store };
}

describe('useResourceSchemas redirect-loop guard', () => {
  beforeEach(() => {
    sessionStorage.clear();
    resetReauthRedirectClaim();
    reauthMock.mockReset();
    notifyError.mockReset();
  });

  it('keeps the loop count and the claim while a redirect is in flight', async () => {
    registerAuthRedirect();
    registerAuthRedirect();
    registerAuthRedirect();
    tryClaimReauthRedirect();

    const { Wrapper } = makeWrapper();
    renderHook(() => useResourceSchemas(), { wrapper: Wrapper });

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(isAuthRedirectLoop()).toBe(true);
    expect(isReauthRedirectPending()).toBe(true);
  });

  it('clears the redirect-loop guard once the session is proven usable', async () => {
    // Several redirects already happened from earlier reauth attempts.
    registerAuthRedirect();
    registerAuthRedirect();
    registerAuthRedirect();
    expect(isAuthRedirectLoop()).toBe(true);

    const { Wrapper } = makeWrapper();
    renderHook(() => useResourceSchemas(), { wrapper: Wrapper });

    // A working session (schema fetched) should clear the loop count.
    await waitFor(() => expect(isAuthRedirectLoop()).toBe(false));
  });

  it('logs in again when the schema request is unauthorized', async () => {
    const { Wrapper, store } = makeWrapper();
    store.set(openapiAtom as any, { state: 'hasError', error: { code: 401 } });
    renderHook(() => useResourceSchemas(), { wrapper: Wrapper });

    await waitFor(() => expect(reauthMock).toHaveBeenCalledTimes(1));
  });

  it.each([
    { code: 502 },
    { code: 503 },
    { code: 504 },
    new TypeError('Failed to fetch'),
  ])('reports an unreachable cluster without logging in for %o', (error) => {
    const { Wrapper, store } = makeWrapper();
    store.set(openapiAtom as any, { state: 'hasError', error });

    const { result } = renderHook(() => useResourceSchemas(), {
      wrapper: Wrapper,
    });

    expect(result.current.clusterUnreachable).toBe(true);
    expect(reauthMock).not.toHaveBeenCalled();
    expect(notifyError).not.toHaveBeenCalled();

    act(() => {
      store.set(openapiAtom as any, { state: 'hasData', data: {} });
    });

    expect(result.current.clusterUnreachable).toBe(false);
  });

  it('still handles an expired session after a connection failure', async () => {
    const { Wrapper, store } = makeWrapper();
    store.set(openapiAtom as any, { state: 'hasError', error: { code: 502 } });
    const { result } = renderHook(() => useResourceSchemas(), {
      wrapper: Wrapper,
    });
    expect(result.current.clusterUnreachable).toBe(true);
    expect(reauthMock).not.toHaveBeenCalled();

    act(() => {
      store.set(openapiAtom as any, {
        state: 'hasError',
        error: { status: 'Failure', code: 401 },
      });
    });

    await waitFor(() => expect(reauthMock).toHaveBeenCalledTimes(1));
    expect(result.current.clusterUnreachable).toBe(false);
  });

  it('does not treat a forbidden request as an outage or an expired session', async () => {
    const { Wrapper, store } = makeWrapper();
    store.set(openapiAtom as any, { state: 'hasError', error: { code: 403 } });
    renderHook(() => useResourceSchemas(), { wrapper: Wrapper });

    await waitFor(() =>
      expect(notifyError).toHaveBeenCalledWith({
        content: 'common.errors.no-permissions',
      }),
    );
    expect(reauthMock).not.toHaveBeenCalled();
  });

  it.each([
    ['rate limited', { code: 429 }],
    ['aborted', new DOMException('Canceled', 'AbortError')],
  ])('ignores a schema request that was %s', (_reason, error) => {
    const { Wrapper, store } = makeWrapper();
    store.set(openapiAtom as any, { state: 'hasError', error });

    renderHook(() => useResourceSchemas(), { wrapper: Wrapper });

    expect(reauthMock).not.toHaveBeenCalled();
    expect(notifyError).not.toHaveBeenCalled();
  });
});
