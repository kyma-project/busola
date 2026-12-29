import { useEffect, useRef } from 'react';
import {
  addWorkerErrorListener,
  addWorkerListener,
  sendWorkerMessage,
  terminateWorker,
} from './resourceSchemaWorkerApi';
import { useAtomValue } from 'jotai';
import { schemaWorkerStatusAtom } from 'state/schemaWorkerStatusAtom';
import { useUrl } from 'hooks/useUrl';
import { authDataAtom } from 'state/authDataAtom';
import { openapiAtom } from 'state/openapi/openapiAtom';
import { openapiLastFetchedAtom } from 'state/openapi/openapiLastFetchedAtom';
import { clusterAtom } from 'state/clusterAtom';
import { isClusterUnreachable } from '../ClusterConnectionError';
import { useNotification } from 'shared/contexts/NotificationContext';
import { useTranslation } from 'react-i18next';
import { useClustersInfo } from 'state/utils/getClustersInfo';
import { useAtom, useSetAtom } from 'jotai';
import { useIsSSOReady } from 'state/ssoDataAtom';
import { renewingAtom } from 'state/renewingAtom';
import { useReauthenticate } from 'state/useReauthenticate';
import { authUserManagerRef } from 'state/authDataAtom';
import {
  isReauthRedirectPending,
  resetAuthRedirectGuard,
} from 'state/utils/authRedirectLoopGuard';

export const useResourceSchemas = () => {
  const { cluster: activeClusterName } = useUrl();
  const authData = useAtomValue(authDataAtom);
  const openApi = useAtomValue(openapiAtom);
  const cluster = useAtomValue(clusterAtom);
  const notification = useNotification();
  const { t } = useTranslation();
  const clusterInfo = useClustersInfo();
  const { currentCluster } = clusterInfo;
  const isSSOReady = useIsSSOReady();
  const renewing = useAtomValue(renewingAtom);
  const reauth = useReauthenticate();
  // Handle each failed request once, even if the next request also fails.
  const handledFailure = useRef<typeof openApi | null>(null);

  const setSchemasState = useSetAtom(schemaWorkerStatusAtom);
  const [lastFetched, setLastFetched] = useAtom(openapiLastFetchedAtom);

  const failure =
    openApi.state === 'hasError' &&
    authData &&
    activeClusterName &&
    activeClusterName === cluster?.contextName &&
    isSSOReady &&
    !renewing
      ? openApi
      : null;
  const clusterUnreachable = isClusterUnreachable(failure?.error);

  useEffect(() => {
    // A successful schema fetch means the session works, so clear the loop count.
    // Not while a redirect is in flight: the data predates it and the claim must stay.
    if (openApi.state === 'hasData' && authData && !isReauthRedirectPending()) {
      resetAuthRedirectGuard();
    }

    if (openApi.state !== 'hasError' || !authData) {
      handledFailure.current = null;
      return;
    }

    if (!failure || clusterUnreachable || handledFailure.current === failure) {
      return;
    }

    handledFailure.current = failure;
    const error = failure.error as { code?: number; name?: string } | undefined;
    if (error?.code === 429 || error?.name === 'AbortError') {
      return;
    }

    notification.notifyError({
      content:
        error?.code === 403
          ? t('common.errors.no-permissions')
          : t('clusters.messages.connection-failed'),
    });

    if (error?.code === 401) {
      reauth(authUserManagerRef.current);
    }
  }, [authData, openApi, failure, clusterUnreachable, t, notification, reauth]);

  useEffect(() => {
    const isNavigatingAway = !currentCluster || !activeClusterName;

    if (isNavigatingAway) {
      setSchemasState({ areSchemasComputed: false, schemasError: null });
      setLastFetched(null);
      return;
    }

    // authData is briefly null during a token refresh, skip so we don't re-resolve the whole OpenAPI
    if (!authData) return;

    // authData updates a few times during cluster load. The below line cancels repeated requests after the first fetch
    if (lastFetched === activeClusterName) return;
    if (openApi.state !== 'hasData') return;

    setLastFetched(activeClusterName);
    sendWorkerMessage('sendingOpenapi', openApi.data, activeClusterName);

    addWorkerListener('computedToJSON', () => {
      setSchemasState({ areSchemasComputed: true, schemasError: null });
    });

    addWorkerListener('customError', (err: Error) => {
      setSchemasState({ areSchemasComputed: false, schemasError: err });
      console.error(err);
    });

    if (!activeClusterName) return;
    addWorkerErrorListener((err: Error) => {
      setSchemasState({ areSchemasComputed: false, schemasError: err });
      console.error(err);
    });
  }, [
    activeClusterName,
    authData,
    openApi,
    lastFetched,
    setSchemasState,
    setLastFetched,
    currentCluster,
  ]);

  useEffect(() => {
    return () => {
      terminateWorker();
    };
  }, []);

  return { clusterUnreachable };
};
