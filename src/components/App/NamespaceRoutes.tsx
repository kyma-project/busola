import { useMemo } from 'react';
import { Routes, Route, useParams } from 'react-router';
import { useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';

import { languageAtom } from 'state/settings/languageAtom';
import { extensionsAtom } from 'state/navigation/extensionsAtom';
import { openapiAtom } from 'state/openapi/openapiAtom';
import { renewingAtom } from 'state/renewingAtom';

import { resourceRoutesNamespaced } from 'resources';
import { createExtensibilityRoutes } from './ExtensibilityRoutes';
import { otherRoutesNamespaced } from 'resources/other';
import { IncorrectPath } from './IncorrectPath';
import {
  ClusterConnectionError,
  isClusterUnreachable,
} from './ClusterConnectionError';
import { useUrl } from 'hooks/useUrl';
import { createNamespaceErrorAtom } from 'state/namespaceErrorAtom';

export default function NamespaceRoutes() {
  const { t } = useTranslation();
  const { namespaceId = '' } = useParams();
  const { clusterUrl, namespaceUrl } = useUrl();
  const language = useAtomValue(languageAtom);
  const extensions = useAtomValue(extensionsAtom);

  const extensibilityRoutes = useMemo(() => {
    if (extensions?.length) {
      return extensions.map((extension) =>
        createExtensibilityRoutes(extension, language),
      );
    }
    return null;
  }, [extensions, language]);

  const openApi = useAtomValue(openapiAtom);
  const renewing = useAtomValue(renewingAtom);
  const namespaceErrorAtom = useMemo(
    () => createNamespaceErrorAtom(namespaceId),
    [namespaceId],
  );
  const error = useAtomValue(namespaceErrorAtom);

  if (
    namespaceId !== '-all-' &&
    (error as { code?: number } | null)?.code === 404
  ) {
    return (
      <IncorrectPath
        to={clusterUrl('overview')}
        message={t('components.incorrect-path.message.cluster')}
      />
    );
  }

  // App handles a failed schema request. Only show a separate warning if
  // the schema loaded and the namespace request alone lost its connection.
  const namespaceUnreachable =
    !renewing &&
    openApi.state === 'hasData' &&
    openApi.data &&
    isClusterUnreachable(error);

  return (
    <>
      {namespaceUnreachable && <ClusterConnectionError />}
      <Routes>
        {extensibilityRoutes && (
          <Route
            path="*"
            element={
              <IncorrectPath
                to={namespaceUrl('')}
                message={t('components.incorrect-path.message.namespace')}
              />
            }
          />
        )}
        {/* extensibility routes should go first, so if someone overwrites the default view, the new one should have a higher priority */}
        {extensibilityRoutes}
        {resourceRoutesNamespaced}
        {otherRoutesNamespaced}
      </Routes>
    </>
  );
}
