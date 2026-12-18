import { describe, it, expect, vi } from 'vitest';
import { HttpError } from 'shared/hooks/BackendAPI/config';
import {
  parseEntrypoint,
  buildPodManifest,
  generateTerminalPodName,
  provisionPod,
} from './provisionPod';
import { FetchFn } from 'shared/hooks/BackendAPI/useFetch';

const NS = 'busola-terminal';
const POD = 'busola-terminal-aabbccdd';

const jsonResponse = (data: any) => new Response(JSON.stringify(data));

describe('generateTerminalPodName', () => {
  it('produces the expected prefix', async () => {
    const name = await generateTerminalPodName(
      'https://example.com',
      'tok123',
      'img',
      '/bin/bash',
    );
    expect(name).toMatch(/^busola-terminal-[0-9a-f]{16}$/);
  });

  it('is deterministic for the same inputs', async () => {
    const a = await generateTerminalPodName(
      'https://cluster.example.com',
      'a',
      'img',
      '/bin/bash',
    );
    const b = await generateTerminalPodName(
      'https://cluster.example.com',
      'a',
      'img',
      '/bin/bash',
    );
    expect(a).toBe(b);
  });

  it('differs for different cluster servers', async () => {
    const a = await generateTerminalPodName(
      'https://cluster-a.example.com',
      't',
      'img',
      '/bin/bash',
    );
    const b = await generateTerminalPodName(
      'https://cluster-b.example.com',
      't',
      'img',
      '/bin/bash',
    );
    expect(a).not.toBe(b);
  });

  it('differs for different credentials', async () => {
    const a = await generateTerminalPodName(
      'https://cluster.example.com',
      'A',
      'img',
      '/bin/bash',
    );
    const b = await generateTerminalPodName(
      'https://cluster.example.com',
      'B',
      'img',
      '/bin/bash',
    );
    expect(a).not.toBe(b);
  });
});

describe('provisionPod', () => {
  const abortController = new AbortController();

  function podFetch(phase = 'Running') {
    return vi.fn<FetchFn>(({ relativeUrl, init }) => {
      const method = init?.method ?? 'GET';
      if (method === 'GET' && relativeUrl.includes('/pods/'))
        return Promise.resolve(jsonResponse({ status: { phase } }));
      return Promise.resolve(jsonResponse({}));
    });
  }

  it('creates the namespace and pod, then resolves once Running', async () => {
    const fetchFn = podFetch('Running');
    await provisionPod({
      fetchFn,
      podName: POD,
      namespace: NS,
      image: 'i',
      command: ['/bin/bash'],
      containerName: 'name',
      abortController,
    });

    expect(fetchFn).toHaveBeenCalledWith(
      expect.objectContaining({
        relativeUrl: '/api/v1/namespaces',
        init: expect.objectContaining({ method: 'POST' }),
      }),
    );
    expect(fetchFn).toHaveBeenCalledWith(
      expect.objectContaining({
        relativeUrl: `/api/v1/namespaces/${NS}/pods`,
        init: expect.objectContaining({ method: 'POST' }),
      }),
    );
  });

  it('forwards the abort controller to every request so teardown can cancel them', async () => {
    const fetchFn = podFetch('Running');
    await provisionPod({
      fetchFn,
      podName: POD,
      namespace: NS,
      image: 'i',
      command: ['/bin/bash'],
      containerName: 'name',
      abortController,
    });

    expect(fetchFn).toHaveBeenCalled();
    for (const [arg] of fetchFn.mock.calls) {
      expect(arg.abortController).toBe(abortController);
    }
  });

  it('stops polling once the controller is aborted', async () => {
    const fetchFn = podFetch('Pending');
    const aborted = new AbortController();
    aborted.abort();
    await expect(
      provisionPod({
        fetchFn,
        podName: POD,
        namespace: NS,
        image: 'i',
        command: ['/bin/bash'],
        containerName: 'name',
        abortController: aborted,
      }),
    ).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('puts the configured image into the pod manifest', async () => {
    const fetchFn = podFetch('Running');
    await provisionPod({
      fetchFn,
      podName: POD,
      namespace: NS,
      image: 'my-registry/dev:1.2.3',
      command: ['/bin/bash'],
      containerName: 'name',
      abortController,
    });
    const podCall = fetchFn.mock.calls.find(([arg]: any) =>
      arg.relativeUrl.endsWith('/pods'),
    );
    expect(podCall?.[0].init.body).toContain('my-registry/dev:1.2.3');
  });

  it('sets PROMPT_COMMAND so the prompt never appears on the same line as partial output', async () => {
    const fetchFn = podFetch('Running');
    await provisionPod({
      fetchFn,
      podName: POD,
      namespace: NS,
      image: 'i',
      command: ['/bin/bash'],
      containerName: 'name',
      abortController,
    });
    const podCall = fetchFn.mock.calls.find(([arg]: any) =>
      arg.relativeUrl.endsWith('/pods'),
    );
    const body = JSON.parse(podCall?.[0].init.body);
    const env: { name: string; value: string }[] =
      body.spec.containers[0].env ?? [];
    const promptCommand = env.find((e) => e.name === 'PROMPT_COMMAND');
    expect(promptCommand).toBeDefined();
    expect(promptCommand?.value).toContain('\\r');
  });

  it('tolerates a 409 when the namespace or pod already exists', async () => {
    const conflict = new HttpError('Conflict', 409, 409);
    const fetchFn = vi.fn<FetchFn>(({ init }) => {
      if ((init?.method ?? 'GET') === 'POST') return Promise.reject(conflict);
      return Promise.resolve(jsonResponse({ status: { phase: 'Running' } }));
    });
    await expect(
      provisionPod({
        fetchFn,
        podName: POD,
        namespace: NS,
        image: 'i',
        command: ['/bin/bash'],
        containerName: 'name',
        abortController,
      }),
    ).resolves.toBeUndefined();
  });

  it('rethrows non-409 errors', async () => {
    const boom = new HttpError('Boom', 500, 500);
    const fetchFn = vi.fn<FetchFn>(() => Promise.reject(boom));
    await expect(
      provisionPod({
        fetchFn,
        podName: POD,
        namespace: NS,
        image: 'i',
        command: ['/bin/bash'],
        containerName: 'name',
        abortController,
      }),
    ).rejects.toBe(boom);
  });

  it('throws when the pod enters a terminal phase', async () => {
    const fetchFn = podFetch('Failed');
    await expect(
      provisionPod({
        fetchFn,
        podName: POD,
        namespace: NS,
        image: 'i',
        command: ['/bin/bash'],
        containerName: 'name',
        abortController,
      }),
    ).rejects.toThrow(/Failed/);
  });

  it('waits for a Terminating pod to be deleted before provisioning a fresh one', async () => {
    let getCallCount = 0;
    const fetchFn = vi.fn<FetchFn>(({ relativeUrl, init }) => {
      const method = init?.method ?? 'GET';
      if (method === 'POST') return Promise.resolve(jsonResponse({}));
      if (relativeUrl.includes(`/pods/${POD}`)) {
        getCallCount++;
        if (getCallCount === 1) {
          // First check: pod exists but is Terminating
          return Promise.resolve(
            jsonResponse({
              metadata: { deletionTimestamp: '2026-09-02T10:00:00Z' },
              status: { phase: 'Running' },
            }),
          );
        }
        if (getCallCount === 2) {
          // Second check: pod is fully gone
          return Promise.reject(new HttpError('Not Found', 404, 404));
        }
        // Third check (pollPodReady): new pod is Running, no deletionTimestamp
        return Promise.resolve(jsonResponse({ status: { phase: 'Running' } }));
      }
      return Promise.resolve(jsonResponse({}));
    });

    await expect(
      provisionPod({
        fetchFn,
        podName: POD,
        namespace: NS,
        image: 'i',
        command: ['/bin/bash'],
        containerName: 'name',
        abortController,
      }),
    ).resolves.toBeUndefined();

    expect(getCallCount).toBeGreaterThanOrEqual(3);
  });

  it('does not wait when no Terminating pod is present', async () => {
    let getCallCount = 0;
    const fetchFn = vi.fn<FetchFn>(({ relativeUrl, init }) => {
      const method = init?.method ?? 'GET';
      if (method === 'POST') return Promise.resolve(jsonResponse({}));
      if (relativeUrl.includes(`/pods/${POD}`)) {
        getCallCount++;
        return Promise.resolve(jsonResponse({ status: { phase: 'Running' } }));
      }
      return Promise.resolve(jsonResponse({}));
    });

    await provisionPod({
      fetchFn,
      podName: POD,
      namespace: NS,
      image: 'i',
      command: ['/bin/bash'],
      containerName: 'name',
      abortController,
    });

    // One pre-check GET + one pollPodReady GET — no deletion-wait loop
    expect(getCallCount).toBe(2);
  });

  it('does not wait when no pod exists yet', async () => {
    let getCallCount = 0;
    const fetchFn = vi.fn<FetchFn>(({ relativeUrl, init }) => {
      const method = init?.method ?? 'GET';
      if (method === 'POST') return Promise.resolve(jsonResponse({}));
      if (relativeUrl.includes(`/pods/${POD}`)) {
        getCallCount++;
        if (getCallCount === 1) {
          // Pre-check: pod doesn't exist yet
          return Promise.reject(new HttpError('Not Found', 404, 404));
        }
        // pollPodReady: new pod is Running
        return Promise.resolve(jsonResponse({ status: { phase: 'Running' } }));
      }
      return Promise.resolve(jsonResponse({}));
    });

    await provisionPod({
      fetchFn,
      podName: POD,
      namespace: NS,
      image: 'i',
      command: ['/bin/bash'],
      containerName: 'name',
      abortController,
    });

    expect(getCallCount).toBe(2);
  });

  it('throws when the deadline expires while waiting for a Terminating pod', async () => {
    vi.useFakeTimers();
    const fetchFn = vi.fn<FetchFn>(({ relativeUrl, init }) => {
      const method = init?.method ?? 'GET';
      if (method === 'POST') return Promise.resolve(jsonResponse({}));
      if (relativeUrl.includes(`/pods/${POD}`))
        return Promise.resolve(
          jsonResponse({
            metadata: { deletionTimestamp: '2026-09-02T10:00:00Z' },
          }),
        );
      return Promise.resolve(jsonResponse({}));
    });

    const provision = provisionPod({
      fetchFn,
      podName: POD,
      namespace: NS,
      image: 'i',
      command: ['/bin/bash'],
      containerName: 'name',
      abortController,
    });
    const assertion = expect(provision).rejects.toThrow(
      'Timed out waiting for terminal pod to finish terminating.',
    );
    await vi.advanceTimersByTimeAsync(120_001);
    await assertion;
    vi.useRealTimers();
  });

  it('throws AbortError when aborted while waiting for a Terminating pod', async () => {
    const aborted = new AbortController();
    let initialCheckDone = false;
    const fetchFn = vi.fn<FetchFn>(({ relativeUrl, init }) => {
      const method = init?.method ?? 'GET';
      if (method === 'POST') return Promise.resolve(jsonResponse({}));
      if (relativeUrl.includes(`/pods/${POD}`)) {
        if (!initialCheckDone) {
          initialCheckDone = true;
          aborted.abort();
        }
        return Promise.resolve(
          jsonResponse({
            metadata: { deletionTimestamp: '2026-09-02T10:00:00Z' },
          }),
        );
      }
      return Promise.resolve(jsonResponse({}));
    });

    await expect(
      provisionPod({
        fetchFn,
        podName: POD,
        namespace: NS,
        image: 'i',
        command: ['/bin/bash'],
        containerName: 'name',
        abortController: aborted,
      }),
    ).rejects.toMatchObject({ name: 'AbortError' });
  });
});

describe('parseEntrypoint', () => {
  it('defaults blank input to /bin/bash', () => {
    expect(parseEntrypoint('')).toEqual(['/bin/bash']);
    expect(parseEntrypoint('   ')).toEqual(['/bin/bash']);
  });

  it('splits on whitespace', () => {
    expect(parseEntrypoint('/bin/sh -l')).toEqual(['/bin/sh', '-l']);
  });
});

describe('buildPodManifest', () => {
  it('uses the provided image and command', () => {
    const manifest = buildPodManifest('pod-x', 'ns', 'c', 'my/img:2', [
      '/bin/zsh',
    ]) as any;
    const container = manifest.spec.containers[0];
    expect(container.image).toBe('my/img:2');
    expect(container.command).toEqual(['/bin/zsh']);
  });
});

describe('generateTerminalPodName', () => {
  it('differs when image or entrypoint differ', async () => {
    const base = await generateTerminalPodName(
      'srv',
      'cred',
      'img:a',
      '/bin/bash',
    );
    const otherImage = await generateTerminalPodName(
      'srv',
      'cred',
      'img:b',
      '/bin/bash',
    );
    const otherEntry = await generateTerminalPodName(
      'srv',
      'cred',
      'img:a',
      '/bin/sh',
    );
    expect(base).not.toBe(otherImage);
    expect(base).not.toBe(otherEntry);
    expect(base).toMatch(/^busola-terminal-[0-9a-f]{16}$/);
  });
});
