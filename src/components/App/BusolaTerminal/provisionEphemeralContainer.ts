import { FetchFn } from 'shared/hooks/BackendAPI/useFetch';

// TODO: once the exec-into-pod branch (#5228) is merged, wire this into a
// PodDebugDialog modelled on PodExecDialog: after attachEphemeralContainer
// resolves, set terminalSessionAtom (status 'attach', ConnectionType.Exec,
// container = the ephemeral container name, command/args from
// parseUserInputIntCommandLib) and open the terminal.

const POLL_INTERVAL_MS = 2000;
const POLL_TIMEOUT_MS = 120_000;
const NAME_SUFFIX_LENGTH = 5;
const NAME_ALPHABET = 'bcdfghjklmnpqrstvwxz2456789';
const FATAL_WAITING_REASONS = [
  'ErrImagePull',
  'ImagePullBackOff',
  'InvalidImageName',
  'CreateContainerConfigError',
  'CreateContainerError',
];

export type EphemeralContainerOptions = {
  image: string;
  targetContainerName?: string;
  command?: string[];
};

// Ephemeral containers can't be removed or edited, so every attach needs a fresh name.
export function generateDebugContainerName(existingNames: string[] = []) {
  let name: string;
  do {
    const bytes = crypto.getRandomValues(new Uint8Array(NAME_SUFFIX_LENGTH));
    const suffix = Array.from(
      bytes,
      (b) => NAME_ALPHABET[b % NAME_ALPHABET.length],
    ).join('');
    name = `debugger-${suffix}`;
  } while (existingNames.includes(name));
  return name;
}

export function buildEphemeralContainerPatch(
  containerName: string,
  { image, targetContainerName, command }: EphemeralContainerOptions,
) {
  return {
    spec: {
      ephemeralContainers: [
        {
          name: containerName,
          image,
          imagePullPolicy: 'IfNotPresent',
          stdin: true,
          tty: true,
          terminationMessagePolicy: 'File',
          ...(targetContainerName && { targetContainerName }),
          ...(command?.length && { command }),
        },
      ],
    },
  };
}

function podUrl(namespace: string, podName: string) {
  return `/api/v1/namespaces/${namespace}/pods/${podName}`;
}

async function pollEphemeralContainerRunning(
  fetchFn: FetchFn,
  namespace: string,
  podName: string,
  containerName: string,
  abortController: AbortController,
): Promise<void> {
  const deadline = Date.now() + POLL_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (abortController.signal.aborted)
      throw new DOMException('Aborted', 'AbortError');
    const res = await fetchFn({
      relativeUrl: podUrl(namespace, podName),
      abortController,
    });
    const pod = await res.json();
    const status = pod?.status?.ephemeralContainerStatuses?.find(
      (s: { name: string }) => s.name === containerName,
    );
    const state = status?.state;
    if (state?.running) return;
    if (state?.terminated) {
      throw new Error(
        `Debug container ${containerName} terminated: ${
          state.terminated.reason ?? state.terminated.exitCode
        }`,
      );
    }
    if (FATAL_WAITING_REASONS.includes(state?.waiting?.reason)) {
      throw new Error(
        `Debug container ${containerName} failed to start: ${
          state.waiting.message ?? state.waiting.reason
        }`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }
  throw new Error(
    `Timed out waiting for debug container ${containerName} to start.`,
  );
}

export async function attachEphemeralContainer({
  fetchFn,
  pod,
  options,
  abortController,
}: {
  fetchFn: FetchFn;
  pod: {
    metadata: { name: string; namespace: string };
    spec?: { ephemeralContainers?: { name: string }[] };
  };
  options: EphemeralContainerOptions;
  abortController: AbortController;
}): Promise<string> {
  const { name: podName, namespace } = pod.metadata;
  const containerName = generateDebugContainerName(
    pod.spec?.ephemeralContainers?.map((c) => c.name),
  );

  await fetchFn({
    relativeUrl: `${podUrl(namespace, podName)}/ephemeralcontainers`,
    abortController,
    init: {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/strategic-merge-patch+json' },
      body: JSON.stringify(
        buildEphemeralContainerPatch(containerName, options),
      ),
    },
  });

  await pollEphemeralContainerRunning(
    fetchFn,
    namespace,
    podName,
    containerName,
    abortController,
  );
  return containerName;
}
