import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useAtom, useSetAtom } from 'jotai';
import { useFeature } from 'hooks/useFeature';
import { useFetch } from 'shared/hooks/BackendAPI/useFetch';
import { useNotification } from 'shared/contexts/NotificationContext';
import {
  configFeaturesNames,
  TerminalFeature as TerminalFeatureConfig,
} from 'state/types';
import { ConnectionType, terminalSessionAtom } from 'state/terminalSessionAtom';
import { showTerminalAtom } from 'state/showTerminalAtom';
import { attachEphemeralContainer } from './provisionEphemeralContainer';
import { TOOLBOX_SHELL_COMMAND, TOOLBOX_SHELL_ENV } from './provisionPod';
import { DEFAULT_TERMINAL_IMAGE } from './useLaunchTerminal';

type DebuggablePod = {
  metadata: { name: string; namespace: string };
  spec?: { ephemeralContainers?: { name: string }[] };
};

export function useAttachDebugContainer() {
  const { t } = useTranslation();
  const { config } = useFeature<TerminalFeatureConfig>(
    configFeaturesNames.TERMINAL,
  );
  const fetchFn = useFetch();
  const notification = useNotification();
  const [terminalSession, setTerminalSession] = useAtom(terminalSessionAtom);
  const setShowTerminal = useSetAtom(showTerminalAtom);

  return useCallback(
    async (pod: DebuggablePod, targetContainerName: string) => {
      const { name: podName, namespace } = pod.metadata;
      // Aborting first silences the previous socket's onclose so it can't overwrite this session.
      terminalSession.abortController?.abort();
      terminalSession.deprovisionPod();

      const abortController = new AbortController();
      setTerminalSession({
        status: 'provisioning',
        abortController,
        deprovisionPod: async () => {},
        podName,
        namespace,
        container: '',
        command: '',
        args: [],
        errorMessage: null,
        connectionType: ConnectionType.Attach,
      });
      setShowTerminal((prev) => ({ ...prev, isOpen: true }));

      try {
        const container = await attachEphemeralContainer({
          fetchFn,
          pod,
          options: {
            image: config?.image ?? DEFAULT_TERMINAL_IMAGE,
            targetContainerName,
            command: TOOLBOX_SHELL_COMMAND,
            env: TOOLBOX_SHELL_ENV,
          },
          abortController,
        });
        setTerminalSession((prev) => ({
          ...prev,
          container,
          status: 'attach',
        }));
      } catch (e: any) {
        if (e?.name === 'AbortError') return;
        console.error(e);
        setTerminalSession((prev) => ({
          ...prev,
          status: 'error',
          errorMessage: e?.message ?? String(e),
        }));
        notification.notifyError({
          title: t('pods.message.debug-container-failed'),
          content: e?.message,
        });
      }
    },
    [
      config?.image,
      fetchFn,
      notification,
      setShowTerminal,
      setTerminalSession,
      t,
      terminalSession,
    ],
  );
}
