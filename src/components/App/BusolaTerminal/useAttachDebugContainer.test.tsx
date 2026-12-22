import { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { useAttachDebugContainer } from './useAttachDebugContainer';
import { attachEphemeralContainer } from './provisionEphemeralContainer';
import { ConnectionType, terminalSessionAtom } from 'state/terminalSessionAtom';
import { showTerminalAtom } from 'state/showTerminalAtom';
import { configurationAtom } from 'state/configuration/configurationAtom';
import { NotificationContext } from 'shared/contexts/NotificationContext';

vi.mock('./provisionEphemeralContainer');

const POD = { metadata: { name: 'my-app', namespace: 'default' } };

let store: ReturnType<typeof createStore>;
const notifyError = vi.fn();

function renderAttachHook() {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Provider store={store}>
      <NotificationContext.Provider
        value={{ isOpen: false, notifySuccess: () => {}, notifyError }}
      >
        {children}
      </NotificationContext.Provider>
    </Provider>
  );
  return renderHook(() => useAttachDebugContainer(), { wrapper }).result;
}

describe('useAttachDebugContainer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store = createStore();
  });

  it('opens the terminal in provisioning state, then attaches to the debug container', async () => {
    let resolveAttach!: (name: string) => void;
    vi.mocked(attachEphemeralContainer).mockReturnValue(
      new Promise((resolve) => (resolveAttach = resolve)),
    );
    const result = renderAttachHook();

    let pending!: Promise<void>;
    act(() => {
      pending = result.current(POD, 'app');
    });
    expect(store.get(showTerminalAtom).isOpen).toBe(true);
    expect(store.get(terminalSessionAtom)).toMatchObject({
      status: 'provisioning',
      podName: 'my-app',
      namespace: 'default',
      connectionType: ConnectionType.Attach,
    });

    await act(async () => {
      resolveAttach('debugger-abcde');
      await pending;
    });
    expect(store.get(terminalSessionAtom)).toMatchObject({
      status: 'attach',
      container: 'debugger-abcde',
    });
  });

  it('uses the dev-toolbox image targeting the chosen container', async () => {
    vi.mocked(attachEphemeralContainer).mockResolvedValue('debugger-abcde');
    const result = renderAttachHook();

    await act(() => result.current(POD, 'app'));

    expect(attachEphemeralContainer).toHaveBeenCalledWith(
      expect.objectContaining({
        pod: POD,
        options: expect.objectContaining({
          image: expect.stringContaining('busola-dev-toolbox'),
          targetContainerName: 'app',
          command: ['/bin/bash'],
        }),
      }),
    );
  });

  it('uses the terminal image from the feature config when set', async () => {
    store.set(configurationAtom, {
      features: {
        TERMINAL: {
          isEnabled: true,
          config: { image: 'registry.example.com/toolbox:1' },
        },
      },
    } as any);
    vi.mocked(attachEphemeralContainer).mockResolvedValue('debugger-abcde');
    const result = renderAttachHook();

    await act(() => result.current(POD, 'app'));

    expect(
      vi.mocked(attachEphemeralContainer).mock.calls[0][0].options.image,
    ).toBe('registry.example.com/toolbox:1');
  });

  it('tears down the previous terminal session first', async () => {
    const previous = {
      ...store.get(terminalSessionAtom),
      abortController: new AbortController(),
      deprovisionPod: vi.fn(async () => {}),
    };
    store.set(terminalSessionAtom, previous);
    vi.mocked(attachEphemeralContainer).mockResolvedValue('debugger-abcde');
    const result = renderAttachHook();

    await act(() => result.current(POD, 'app'));

    expect(previous.abortController.signal.aborted).toBe(true);
    expect(previous.deprovisionPod).toHaveBeenCalled();
  });

  it('reports failures to the user', async () => {
    vi.mocked(attachEphemeralContainer).mockRejectedValue(
      new Error('forbidden'),
    );
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const result = renderAttachHook();

    await act(() => result.current(POD, 'app'));

    expect(store.get(terminalSessionAtom)).toMatchObject({
      status: 'error',
      errorMessage: 'forbidden',
    });
    expect(notifyError).toHaveBeenCalledWith(
      expect.objectContaining({ content: 'forbidden' }),
    );
  });

  it('stays quiet when the user cancels by closing the terminal', async () => {
    vi.mocked(attachEphemeralContainer).mockRejectedValue(
      new DOMException('Aborted', 'AbortError'),
    );
    const result = renderAttachHook();

    await act(() => result.current(POD, 'app'));

    expect(notifyError).not.toHaveBeenCalled();
    expect(store.get(terminalSessionAtom).status).toBe('provisioning');
  });
});
