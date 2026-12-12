import { useGet } from 'shared/hooks/BackendAPI/useGet';
import { useGetYAMLModuleTemplates } from './hooks';
import { useMemo } from 'react';
import {
  KymaResourceStatusModuleType,
  KymaResourceType,
  ModuleReleaseMetaListType,
  ModuleTemplateType,
} from './support';

export function useKymaModulesQuery(pollingInterval?: number) {
  const kyma = useKymaQuery(pollingInterval) as {
    data: { status: { modules: KymaResourceStatusModuleType[] } } | null;
    loading: boolean;
    error: Error | null;
  };
  return {
    loading: kyma.loading,
    modules: kyma.data?.status?.modules || [],
    error: kyma.error,
  };
}

export function useKymaQuery(pollingInterval = 3000) {
  const {
    data: kymaResources,
    loading: loadingKymaResources,
    error: errorKymaResources,
  } = useGet(
    '/apis/operator.kyma-project.io/v1beta2/namespaces/kyma-system/kymas',
  ) as {
    data: { items: KymaResourceType[] } | null;
    loading: boolean;
    error: Error | null;
  };

  const resourceName = useMemo(
    () =>
      kymaResources?.items.find((kymaResource) => kymaResource?.status)
        ?.metadata.name || kymaResources?.items[0]?.metadata?.name,
    [kymaResources],
  );

  const kymaResourceUrl = `/apis/operator.kyma-project.io/v1beta2/namespaces/kyma-system/kymas/${resourceName}`;

  const {
    data: kymaResource,
    loading: loadingKyma,
    error: errorKyma,
  } = useGet(kymaResourceUrl, {
    pollingInterval,
    skip: !!(!resourceName || errorKymaResources),
  });

  return {
    data: kymaResource as KymaResourceType | null,
    resourceUrl: kymaResourceUrl,
    error: errorKymaResources || errorKyma,
    loading: loadingKymaResources || loadingKyma,
  };
}

export function useModuleTemplatesQuery({
  skip = false,
  pollingInterval = 3000,
}) {
  const modulesResourceUrl = `/apis/operator.kyma-project.io/v1beta2/moduletemplates`;

  const { data, loading } = useGet(modulesResourceUrl, {
    pollingInterval,
    skip: skip,
  }) as {
    data: { items: ModuleTemplateType[] } | null;
    loading: boolean;
  };
  return {
    data,
    loading,
  };
}

export function useExternalCommunityModulesQuery() {
  const communityModulesRepoUrl = `https://kyma-project.github.io/community-modules/all-modules.yaml`;

  const {
    resources: data,
    error,
    loading,
  } = useGetYAMLModuleTemplates(communityModulesRepoUrl);

  return { data, loading, error };
}

export function useModulesReleaseQuery({
  skip = false,
  pollingInterval = 3000,
}) {
  const modulesReleaseMetaResourceUrl = `/apis/operator.kyma-project.io/v1beta2/modulereleasemetas`;

  const { data, loading } = useGet(modulesReleaseMetaResourceUrl, {
    pollingInterval,
    skip: skip,
  }) as { data: ModuleReleaseMetaListType | null; loading: boolean };

  return { data, loading };
}
