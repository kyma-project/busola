import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from 'jotai';
import { useTranslation } from 'react-i18next';

import {
  ErrorModal,
  retryActions,
} from 'shared/contexts/ErrorModal/ErrorModal';
import { useFormNavigation } from 'shared/hooks/useFormNavigation';
import { isResourceEditedAtom } from 'state/resourceEditedAtom';

export function isClusterUnreachable(error: unknown) {
  const code = (error as { code?: number } | null)?.code;
  return (
    code === 502 || code === 503 || code === 504 || error instanceof TypeError
  );
}

export function ClusterConnectionError() {
  const { t } = useTranslation();
  const [dismissed, setDismissed] = useState(false);
  const { navigateSafely, cancelDiscard } = useFormNavigation();
  const store = useStore();

  // Discovery and extensions may have failed along with the schema request.
  const reload = useCallback(() => window.location.reload(), []);

  useEffect(() => {
    return () => {
      // The connection can recover while the discard prompt is open.
      if (store.get(isResourceEditedAtom).discardAction === reload) {
        cancelDiscard();
      }
    };
  }, [cancelDiscard, reload, store]);

  if (dismissed) return null;

  return createPortal(
    <ErrorModal
      header={t('clusters.messages.unreachable-title')}
      content={t('clusters.messages.unreachable')}
      close={() => setDismissed(true)}
      actions={retryActions(t('common.buttons.retry'), () =>
        navigateSafely(reload),
      )}
    />,
    document.body,
  );
}
