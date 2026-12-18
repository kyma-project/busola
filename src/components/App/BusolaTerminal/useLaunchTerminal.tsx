import { createHeaders } from 'shared/hooks/BackendAPI/createHeaders';
import {
  generateTerminalPodName,
  parseEntrypoint,
  provisionPod,
} from 'components/App/BusolaTerminal/provisionPod';
import { FetchFn, useFetch } from 'shared/hooks/BackendAPI/useFetch';
import {
  ConnectionType,
  terminalSessionAtom,
  TerminalSessionState,
} from 'state/terminalSessionAtom';
import { authDataAtom } from 'state/authDataAtom';
import { clusterAtom } from 'state/clusterAtom';
import { ssoDataAtom } from 'state/ssoDataAtom';
import { SetStateAction, useCallback, useRef } from 'react';
import { useAtom, useAtomValue } from 'jotai';
import { useFeature } from 'hooks/useFeature';
import { configFeaturesNames, TerminalFeature } from 'state/types';
import { showTerminalAtom } from 'state/showTerminalAtom';
import { readTerminalUserConfig } from './terminalUserConfig';

export const DEFAULT_IMAGE =
  'europe-docker.pkg.dev/kyma-project/prod/busola-dev-toolbox:latest';
export const DEFAULT_ENTRYPOINT = '/bin/bash';
export const DEFAULT_INACTIVITY_TIMEOUT = '5';
export const DEFAULT_INACTIVITY_TIMEOUT_UNIT = 'minute';
export const TERMINAL_NAMESPACE_NAME = 'busola-terminal';
export const TERMINAL_CONTAINER_NAME = 'dev-toolbox';

export function useLaunchTerminal(): () => void {
  const { config } = useFeature<TerminalFeature>(configFeaturesNames.TERMINAL);
  const [showTerminal, setShowTerminal] = useAtom(showTerminalAtom);
  const [sessionInfo] = useAtom(terminalSessionAtom);
  const provision = useProvisionTerminal();

  return useCallback(() => {
    if (showTerminal.isOpen) {
      // Terminal will be closed, abort and deprovision the active session
      sessionInfo.abortController?.abort();
      sessionInfo.deprovisionPod();
    } else {
      // Terminal will be opened, provision a pod with the stored user config,
      // falling back to the deployment/default values when nothing is stored.
      const stored = readTerminalUserConfig();
      provision(
        stored.image ?? config?.image ?? DEFAULT_IMAGE,
        stored.entrypoint ?? DEFAULT_ENTRYPOINT,
      );
    }
    setShowTerminal((prev) => ({ ...prev, isOpen: !prev.isOpen }));
  }, [showTerminal.isOpen, sessionInfo, setShowTerminal, provision, config]);
}

export function useProvisionTerminal(): (
  image: string,
  entrypoint: string,
) => void {
  const authData = useAtomValue(authDataAtom);
  const cluster = useAtomValue(clusterAtom);
  const ssoData = useAtomValue(ssoDataAtom);
  const fetchFn = useFetch();
  const [, setSessionInfo] = useAtom(terminalSessionAtom);
  const abortCtrlRef = useRef<AbortController | null>(null);

  return useCallback(
    (image: string, entrypoint: string) => {
      // cancel any in-progress provision
      abortCtrlRef.current?.abort();
      abortCtrlRef.current = null;

      (async () => {
        const clusterServer =
          cluster?.currentContext?.cluster?.cluster?.server ?? '';

        const abortController = new AbortController();
        abortCtrlRef.current = abortController;
        const authHeaders = new Headers(
          createHeaders(authData, cluster, ssoData),
        );
        const credential =
          authHeaders.get('X-K8s-Authorization')?.replace('Bearer ', '') ??
          authHeaders.get('X-Client-Certificate-Data') ??
          '';
        // Normalize entrypoint once so the hash and the pod command stay in sync
        const command = parseEntrypoint(entrypoint);
        const podName = await generateTerminalPodName(
          clusterServer,
          credential,
          image,
          command.join(' '),
        );
        await createBusolaTerminalPod(
          fetchFn,
          setSessionInfo,
          image,
          podName,
          command,
          TERMINAL_NAMESPACE_NAME,
          TERMINAL_CONTAINER_NAME,
          abortController,
        );
      })()
        .catch((err) => {
          if ((err as Error)?.name === 'AbortError') {
            console.warn('Aborting provisioning of Terminal pod');
            return;
          }
          setSessionInfo((prev) => ({
            ...prev,
            status: 'idle',
            errorMessage: String(err),
          }));
          throw err;
        })
        .finally(() => {
          abortCtrlRef.current = null;
        });
    },
    [authData, cluster, fetchFn, setSessionInfo, ssoData],
  );
}

async function createBusolaTerminalPod(
  fetchFn: FetchFn,
  setSession: (update: SetStateAction<TerminalSessionState>) => void,
  image: string,
  podName: string,
  command: string[],
  namespace: string,
  containerName: string,
  abortController: AbortController,
): Promise<void> {
  setSession({
    connectionType: ConnectionType.Attach,
    podName: podName,
    container: containerName,
    namespace,
    command: command.join(' '),
    abortController,
    status: 'provisioning',
    deprovisionPod: deprovisionPod(fetchFn, namespace, podName, setSession),
    errorMessage: null,
  });
  try {
    await provisionPod({
      fetchFn,
      podName,
      image,
      command,
      namespace,
      containerName,
      abortController,
    });
  } catch (e) {
    abortController.abort(e);
    throw e;
  }

  setSession((prev) => ({
    ...prev,
    status: 'provisioned',
  }));
}

function deprovisionPod(
  fetchFn: FetchFn,
  namespace: string,
  podName: string,
  setSession: (update: SetStateAction<TerminalSessionState>) => void,
) {
  return async () => {
    setSession((prev) => ({ ...prev, status: 'idle' }));
    try {
      await fetchFn({
        relativeUrl: `/api/v1/namespaces/${namespace}/pods/${podName}`,
        init: { method: 'DELETE' },
      });
    } catch (e) {
      console.warn(`Failed to deprovision terminal pod ${podName}`, e);
    }
  };
}
