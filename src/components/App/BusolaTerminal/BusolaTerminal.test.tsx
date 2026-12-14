import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, act, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { Terminal } from '@xterm/xterm';
import { BusolaTerminal } from './BusolaTerminal';
import { clusterAtom } from 'state/clusterAtom';
import { showTerminalAtom } from 'state/showTerminalAtom';
import { ConnectionType, terminalSessionAtom } from 'state/terminalSessionAtom';

const mockLocation = vi.hoisted(() => ({ pathname: '/namespace/default' }));
const mockProvision = vi.hoisted(() => vi.fn());
const settingsDialogProps = vi.hoisted(
  () => [] as Array<{ defaultImage: string }>,
);

vi.mock('./useLaunchTerminal', () => ({
  DEFAULT_IMAGE: 'default-image:latest',
  useProvisionTerminal: () => mockProvision,
  useLaunchTerminal: () => vi.fn(),
}));

// The dialog itself is covered by TerminalSettingsDialog.test.tsx; here we only
// care whether BusolaTerminal mounts it (i.e. the settings popup is open).
vi.mock('./TerminalSettingsDialog', () => ({
  TerminalSettingsDialog: (props: { defaultImage: string }) => {
    settingsDialogProps.push(props);
    return <div data-testid="terminal-settings-dialog" />;
  },
}));

vi.mock('@xterm/xterm', () => ({
  Terminal: vi.fn(function () {
    return {
      loadAddon: vi.fn(),
      open: vi.fn(),
      options: {},
      dispose: vi.fn(),
      onData: vi.fn(() => ({ dispose: vi.fn() })),
    };
  }),
}));

vi.mock('@xterm/addon-fit', () => ({
  FitAddon: vi.fn(function () {
    return { fit: vi.fn() };
  }),
}));

vi.mock('./useTerminalSession', () => ({
  useTerminalSession: () => ({ connect: vi.fn(), disconnect: vi.fn() }),
}));

vi.mock('react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router')>();
  return { ...actual, useLocation: () => mockLocation };
});

vi.mock('@ui5/webcomponents-react', () => ({
  Button: () => null,
  Card: ({ children }: { children?: unknown }) => children as never,
  Title: () => null,
}));

const themeLoadedListeners = vi.hoisted(() => [] as Array<() => void>);
vi.mock('@ui5/webcomponents-base', () => ({
  attachThemeLoaded: vi.fn((cb: () => void) => themeLoadedListeners.push(cb)),
  detachThemeLoaded: vi.fn((cb: () => void) => {
    const index = themeLoadedListeners.indexOf(cb);
    if (index >= 0) themeLoadedListeners.splice(index, 1);
  }),
}));

const xtermTheme = vi.hoisted(() => ({ current: { background: '#initial' } }));
vi.mock('./terminalThemes', () => ({
  getXtermTheme: vi.fn(() => xtermTheme.current),
  TERMINAL_MIN_HEIGHT: 100,
}));

window.matchMedia = vi.fn().mockReturnValue({
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  matches: false,
});

const makeCluster = (name: string) =>
  ({
    name,
    contextName: name,
    config: null,
    currentContext: {
      cluster: { cluster: { server: 'https://example.com' }, name },
      user: { user: {}, name: 'admin' },
      context: { cluster: name, user: 'admin' },
      name,
    },
    kubeconfig: {},
  }) as any;

describe('BusolaTerminal', () => {
  beforeEach(() => {
    mockLocation.pathname = '/namespace/default';
    themeLoadedListeners.length = 0;
    xtermTheme.current = { background: '#initial' };
    settingsDialogProps.length = 0;
    mockProvision.mockReset();
    localStorage.clear();
  });

  it('re-applies the terminal colors when the UI5 theme changes', async () => {
    const store = createStore();
    store.set(clusterAtom, makeCluster('cluster-a'));
    store.set(showTerminalAtom, {
      isDocked: true,
      isFullscreen: false,
      isOpen: true,
      dockedHeight: 0,
    });

    store.set(terminalSessionAtom, {
      status: 'provisioned',
      podName: 'busola-terminal-aabbccdd',
      errorMessage: null,
      command: 'bash',
      container: 'dev-toolbox',
      namespace: 'busola-terminal',
      connectionType: ConnectionType.Attach,
      abortController: null,
      deprovisionPod: async () => {},
    });

    render(
      <Provider store={store}>
        <BusolaTerminal />
      </Provider>,
    );

    const term = (
      Terminal as unknown as ReturnType<typeof vi.fn>
    ).mock.results.at(-1)!.value;

    // Simulate UI5 finishing the async application of a new theme's variables.
    xtermTheme.current = { background: '#changed' };
    await act(async () => {
      themeLoadedListeners.forEach((listener) => listener());
    });

    expect(term.options.theme).toEqual({ background: '#changed' });
  });

  it('closes when the active cluster changes', async () => {
    const store = createStore();
    store.set(clusterAtom, makeCluster('cluster-a'));
    store.set(showTerminalAtom, {
      isDocked: true,
      isFullscreen: false,
      isOpen: true,
      dockedHeight: 0,
    });

    render(
      <Provider store={store}>
        <BusolaTerminal />
      </Provider>,
    );

    await act(async () => {
      store.set(clusterAtom, makeCluster('cluster-b'));
    });

    expect(store.get(showTerminalAtom).isOpen).toBe(false);
  });

  it('does not close when the cluster stays the same', async () => {
    const store = createStore();
    store.set(clusterAtom, makeCluster('cluster-a'));
    store.set(showTerminalAtom, {
      isDocked: true,
      isFullscreen: false,
      isOpen: true,
      dockedHeight: 0,
    });

    render(
      <Provider store={store}>
        <BusolaTerminal />
      </Provider>,
    );

    await act(async () => {
      store.set(clusterAtom, makeCluster('cluster-a'));
    });

    expect(store.get(showTerminalAtom).isOpen).toBe(true);
  });

  it('closes when switching back to the original cluster after reopening on a different cluster', async () => {
    const store = createStore();
    store.set(clusterAtom, makeCluster('cluster-a'));
    store.set(showTerminalAtom, {
      isDocked: true,
      isFullscreen: false,
      isOpen: true,
      dockedHeight: 0,
    });

    const { unmount } = render(
      <Provider store={store}>
        <BusolaTerminal />
      </Provider>,
    );

    // Switch to cluster-b — terminal closes
    await act(async () => {
      store.set(clusterAtom, makeCluster('cluster-b'));
    });
    expect(store.get(showTerminalAtom).isOpen).toBe(false);

    // Simulate terminal reopening on cluster-b: unmount the old instance and
    // mount a fresh one (openedOnClusterRef initializes to "cluster-b")
    unmount();
    store.set(showTerminalAtom, {
      isDocked: true,
      isFullscreen: false,
      isOpen: true,
      dockedHeight: 0,
    });
    render(
      <Provider store={store}>
        <BusolaTerminal />
      </Provider>,
    );

    // Switch back to cluster-a — terminal should close again
    await act(async () => {
      store.set(clusterAtom, makeCluster('cluster-a'));
    });

    expect(store.get(showTerminalAtom).isOpen).toBe(false);
  });

  it('closes when the cluster is cleared (e.g. user logs out)', async () => {
    const store = createStore();
    store.set(clusterAtom, makeCluster('cluster-a'));
    store.set(showTerminalAtom, {
      isDocked: true,
      isFullscreen: false,
      isOpen: true,
      dockedHeight: 0,
    });

    render(
      <Provider store={store}>
        <BusolaTerminal />
      </Provider>,
    );

    await act(async () => {
      store.set(clusterAtom, null);
    });

    expect(store.get(showTerminalAtom).isOpen).toBe(false);
  });

  it('opens the settings popup automatically when the session is idle', () => {
    const store = createStore();
    // terminalSessionAtom defaults to { status: 'idle' }
    render(
      <Provider store={store}>
        <BusolaTerminal />
      </Provider>,
    );

    expect(screen.getByTestId('terminal-settings-dialog')).toBeInTheDocument();
  });

  it('passes the admin-configured default image to the settings popup', () => {
    const store = createStore();
    render(
      <Provider store={store}>
        <BusolaTerminal />
      </Provider>,
    );

    expect(settingsDialogProps.at(-1)?.defaultImage).toBe(
      'default-image:latest',
    );
  });

  it('does not open the settings popup while a session is active', () => {
    const store = createStore();
    store.set(terminalSessionAtom, {
      status: 'connected',
      podName: 'busola-terminal-aabbccdd',
      errorMessage: null,
      command: 'bash',
      container: 'dev-toolbox',
      namespace: 'busola-terminal',
      connectionType: ConnectionType.Attach,
      abortController: null,
      deprovisionPod: async () => {},
    });

    render(
      <Provider store={store}>
        <BusolaTerminal />
      </Provider>,
    );

    expect(
      screen.queryByTestId('terminal-settings-dialog'),
    ).not.toBeInTheDocument();
  });
});
