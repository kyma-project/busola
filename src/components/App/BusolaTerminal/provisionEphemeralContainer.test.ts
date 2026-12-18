import { describe, it, expect, vi, afterEach } from 'vitest';
import { FetchFn } from 'shared/hooks/BackendAPI/useFetch';
import {
  attachEphemeralContainer,
  buildEphemeralContainerPatch,
  generateDebugContainerName,
} from './provisionEphemeralContainer';

const NS = 'default';
const POD = 'my-app-123';
const POD_URL = `/api/v1/namespaces/${NS}/pods/${POD}`;

const jsonResponse = (data: any) => new Response(JSON.stringify(data));

function podResource(ephemeralNames: string[] = []) {
  return {
    metadata: { name: POD, namespace: NS },
    spec: { ephemeralContainers: ephemeralNames.map((name) => ({ name })) },
  };
}

function fetchWithStates(states: Record<string, any>[]) {
  let patchedName = '';
  let call = 0;
  return vi.fn<FetchFn>(({ init }) => {
    if (init?.method === 'PATCH') {
      patchedName = JSON.parse(init.body).spec.ephemeralContainers[0].name;
      return Promise.resolve(jsonResponse({}));
    }
    const state = states[Math.min(call++, states.length - 1)];
    return Promise.resolve(
      jsonResponse({
        status: {
          ephemeralContainerStatuses: [{ name: patchedName, state }],
        },
      }),
    );
  });
}

describe('generateDebugContainerName', () => {
  it('produces a debugger- prefixed DNS-safe name', () => {
    expect(generateDebugContainerName()).toMatch(/^debugger-[a-z0-9]{5}$/);
  });

  it('avoids names that already exist on the pod', () => {
    const spy = vi
      .spyOn(crypto, 'getRandomValues')
      .mockImplementationOnce((arr: any) => arr.fill(0))
      .mockImplementationOnce((arr: any) => arr.fill(1));
    expect(generateDebugContainerName(['debugger-bbbbb'])).toBe(
      'debugger-ccccc',
    );
    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });
});

describe('buildEphemeralContainerPatch', () => {
  it('builds an interactive ephemeral container spec', () => {
    const patch = buildEphemeralContainerPatch('debugger-abcde', {
      image: 'busybox',
      targetContainerName: 'app',
    });
    expect(patch.spec.ephemeralContainers).toEqual([
      expect.objectContaining({
        name: 'debugger-abcde',
        image: 'busybox',
        targetContainerName: 'app',
        stdin: true,
        tty: true,
      }),
    ]);
  });

  it('omits optional fields when not provided', () => {
    const [container] = buildEphemeralContainerPatch('d', { image: 'i' }).spec
      .ephemeralContainers;
    expect(container).not.toHaveProperty('targetContainerName');
    expect(container).not.toHaveProperty('command');
  });
});

describe('attachEphemeralContainer', () => {
  afterEach(() => vi.useRealTimers());

  it('patches the ephemeralcontainers subresource and resolves with the container name once running', async () => {
    const fetchFn = fetchWithStates([{ running: {} }]);
    const name = await attachEphemeralContainer({
      fetchFn,
      pod: podResource(),
      options: { image: 'busybox', targetContainerName: 'app' },
      abortController: new AbortController(),
    });

    expect(name).toMatch(/^debugger-/);
    expect(fetchFn).toHaveBeenCalledWith(
      expect.objectContaining({
        relativeUrl: `${POD_URL}/ephemeralcontainers`,
        init: expect.objectContaining({
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/strategic-merge-patch+json',
          },
        }),
      }),
    );
  });

  it('keeps polling while the container is still being created', async () => {
    vi.useFakeTimers();
    const fetchFn = fetchWithStates([
      { waiting: { reason: 'ContainerCreating' } },
      { running: {} },
    ]);
    const promise = attachEphemeralContainer({
      fetchFn,
      pod: podResource(),
      options: { image: 'busybox' },
      abortController: new AbortController(),
    });
    await vi.advanceTimersByTimeAsync(2000);
    await expect(promise).resolves.toMatch(/^debugger-/);
    expect(fetchFn).toHaveBeenCalledTimes(3);
  });

  it('fails fast when the image cannot be pulled', async () => {
    const fetchFn = fetchWithStates([
      { waiting: { reason: 'ErrImagePull', message: 'not found' } },
    ]);
    await expect(
      attachEphemeralContainer({
        fetchFn,
        pod: podResource(),
        options: { image: 'does-not-exist' },
        abortController: new AbortController(),
      }),
    ).rejects.toThrow('not found');
  });

  it('fails when the container terminates before it is attached', async () => {
    const fetchFn = fetchWithStates([
      { terminated: { reason: 'Error', exitCode: 1 } },
    ]);
    await expect(
      attachEphemeralContainer({
        fetchFn,
        pod: podResource(),
        options: { image: 'busybox' },
        abortController: new AbortController(),
      }),
    ).rejects.toThrow('terminated');
  });

  it('stops polling when aborted', async () => {
    const abortController = new AbortController();
    const fetchFn = vi.fn<FetchFn>(({ init }) => {
      if (init?.method !== 'PATCH') abortController.abort();
      return Promise.resolve(jsonResponse({ status: {} }));
    });
    await expect(
      attachEphemeralContainer({
        fetchFn,
        pod: podResource(),
        options: { image: 'busybox' },
        abortController,
      }),
    ).rejects.toThrow('Aborted');
  });
});
