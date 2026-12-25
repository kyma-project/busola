import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAtomValue } from 'jotai';
import { isEqual } from 'lodash';
import pluralize from 'pluralize';
import { useGet, useSingleGet } from 'shared/hooks/BackendAPI/useGet';
import { useFetch } from 'shared/hooks/BackendAPI/useFetch';
import { getUrl } from 'resources/Namespaces/YamlUpload/useUploadResources';

import {
  ConditionType,
  DEFAULT_K8S_NAMESPACE,
  fetchLiveResource,
  getResourceListPath,
  getResourcePath,
  KymaResourceType,
  ModuleManagerType,
  ModuleTemplateListType,
  ModuleTemplateStatus,
  ModuleTemplateType,
} from './support';
import {
  getInstalledModules,
  getNotInstalledModules,
  postForCommunityResources,
} from 'components/Modules/community/communityModulesHelpers';
import { allNodesAtomSync } from 'state/navigation/allNodesAtom';
import { HttpError } from 'shared/hooks/BackendAPI/config';
import { usePost } from 'shared/hooks/BackendAPI/usePost';
import { usePopulateWithNamespace } from 'hooks/usePopulateWithNamespace';
import { useTranslation } from 'react-i18next';
import type { K8sResource } from 'types';
import { retryOnError } from 'shared/utils/retry';
import {
  clearVisibleInterval,
  setVisibleInterval,
} from 'shared/utils/visibleInterval';

export function useModuleStatus(resource: KymaResourceType) {
  const fetch = useFetch();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const path = getResourcePath(resource);
  useEffect(() => {
    async function fetchModule() {
      if (!resource) return;
      try {
        const response = await fetch({ relativeUrl: path });
        const status = (await response.json())?.status;
        setData(status);
      } catch (e) {
        if (e instanceof Error) {
          setError(e);
        }
      } finally {
        setLoading(false);
      }
    }

    fetchModule();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  return { data, loading, error };
}

export const useFetchModuleData = (
  moduleTemplates: ModuleTemplateListType,
  selector: (_: ModuleTemplateType) => any,
  label: string,
  moduleTemplatesLoading?: boolean,
  pollingInterval?: number,
) => {
  const [data, setData] = useState<Record<string, any>>({});
  const [error, setError] = useState<null | string>(null);
  const [loading, setLoading] = useState(true);
  const fetch = useFetch();
  const singleGetFn = useSingleGet();
  const isFetching = useRef(false);

  const allNodes = useAtomValue(allNodesAtomSync);
  const clusterNodes = allNodes.filter((node) => !node.namespaced);
  const namespaceNodes = allNodes.filter((node) => node.namespaced);

  const fetchAll = useEffectEvent(async (isPolling: boolean) => {
    if (isFetching.current) {
      return;
    }

    const items = moduleTemplates?.items ?? [];

    if (!items.length) {
      if (!isPolling) {
        setData({});
        setLoading(false);
      }
      return;
    }

    isFetching.current = true;
    setError(null);
    const cache: Record<string, any> = {};
    const errors: string[] = [];
    const lookups = new Map<string, Promise<K8sResource | null>>();

    const results = await Promise.allSettled(
      items.map(async (moduleTemplate) => {
        const name = moduleTemplate?.metadata?.name;
        const resource = selector(moduleTemplate);

        if (!name || !resource) {
          return { name, data: null };
        }

        const resourceKind = resource?.kind;
        if (resourceKind) {
          const resourceType = pluralize(resourceKind.toLowerCase());
          const isKnownResource = allNodes.some(
            (n: any) => n.resourceType === resourceType,
          );
          if (!isKnownResource) return { name, data: null };
        }

        try {
          const resourceUrl = await getUrl(
            resource,
            resource?.metadata?.namespace ||
              resource?.namespace ||
              DEFAULT_K8S_NAMESPACE,
            clusterNodes,
            namespaceNodes,
            singleGetFn,
          );
          if (!resourceUrl) return { name, data: null };
          const resourceName = resource?.metadata?.name || resource?.name;
          const url = `${resourceUrl}?fieldSelector=metadata.name=${encodeURIComponent(resourceName)}`;
          let lookup = lookups.get(url);
          if (!lookup) {
            lookup = fetch({ relativeUrl: url })
              .then((response) => response.json())
              .then((list) => list?.items?.[0] ?? null);
            lookups.set(url, lookup);
          }
          return { name, data: await lookup };
        } catch (e) {
          errors.push(
            `Error fetching ${label} for module "${name}": ${
              e instanceof Error ? e.message : 'Unknown error'
            }`,
          );
          return { name, data: null };
        }
      }),
    );

    for (const result of results) {
      if (result.status === 'fulfilled') {
        const { name, data } = result.value || {};
        if (name && data) {
          cache[`${name}:${data.metadata.namespace}`] = data;
        }
      }
    }

    // Don't clear data during polling if all fetches fail
    if (Object.keys(cache).length > 0 || !isPolling || !errors.length) {
      setData((prev) => (isEqual(prev, cache) ? prev : cache));
    }
    if (errors.length) setError(errors.join('\n'));
    setLoading(false);
    isFetching.current = false;
  });

  // Every template poll delivers a new moduleTemplates object and allNodes
  // changes several times while extensions load, so restart polling only when
  // the lookups change or the nodes first arrive.
  const lookupKey = JSON.stringify(
    (moduleTemplates?.items ?? []).map((template) => [
      template?.metadata?.name,
      selector(template),
    ]),
  );
  const hasNodes = allNodes.length > 0;

  useEffect(() => {
    if (moduleTemplatesLoading) {
      return;
    }

    fetchAll(false);

    if (pollingInterval && pollingInterval > 0) {
      const handle = setVisibleInterval(() => fetchAll(true), pollingInterval);
      return () => clearVisibleInterval(handle);
    }
  }, [lookupKey, hasNodes, moduleTemplatesLoading, pollingInterval]);

  const getItem = useCallback(
    (name: string, namespace: string) => data[`${name}:${namespace}`],
    [data],
  );

  return { loading, error, data, getItem };
};

export const COMMUNITY_MODULES_POLLING_INTERVAL = 5000; // 5 seconds

export const useGetInstalledNotInstalledModules = (
  moduleTemplates: ModuleTemplateListType,
  moduleTemplatesLoading?: boolean,
  pollingInterval = COMMUNITY_MODULES_POLLING_INTERVAL,
): {
  installed: ModuleTemplateListType;
  notInstalled: ModuleTemplateListType;
  installedVersions: Map<string, string>;
  loading: boolean;
  error?: string | null;
} => {
  const {
    data: managers,
    loading,
    error,
  } = useFetchModuleData(
    moduleTemplates,
    (module: ModuleTemplateType) => module?.spec?.manager ?? null,
    'manager',
    moduleTemplatesLoading,
    pollingInterval,
  );

  return useMemo(() => {
    if (moduleTemplatesLoading) {
      return {
        installed: { items: [] },
        notInstalled: { items: [] },
        installedVersions: new Map(),
        loading: true,
        error: null,
      };
    }
    if (!moduleTemplates) {
      return {
        installed: { items: [] },
        notInstalled: { items: [] },
        installedVersions: new Map(),
        loading: false,
        error: null,
      };
    }

    const { items: installedItems, installedVersions } = getInstalledModules(
      moduleTemplates,
      managers,
    );
    const notInstalled = getNotInstalledModules(moduleTemplates, managers);

    return {
      installed: { items: installedItems },
      notInstalled,
      installedVersions,
      loading,
      error,
    };
  }, [moduleTemplates, managers, moduleTemplatesLoading, loading, error]);
};

export function useGetManagerStatus(manager?: ModuleManagerType) {
  const fetch = useFetch();
  const [data, setData] = useState<any>({
    state: ModuleTemplateStatus.Unknown,
    message: null,
  });
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (manager) {
      const listPath = getResourceListPath({
        apiVersion: `${manager?.group}/${manager?.version}`,
        kind: manager?.kind,
        metadata: {
          name: manager?.name,
          namespace: manager?.namespace,
        },
      } as KymaResourceType);

      async function fetchResource() {
        try {
          const response = await fetch({ relativeUrl: listPath });
          const list = await response.json();
          const item = list?.items?.[0];
          if (!item) return;

          const status = item?.status;
          if (status.state) {
            setData({ state: status.state, message: status?.message });
            return;
          }

          const allNotTrue = status?.conditions?.filter(
            (condition: ConditionType) => condition?.status !== 'True',
          );
          if (allNotTrue.length !== 0) {
            const latestCondition = allNotTrue.reduce(
              (acc: ConditionType, condition: ConditionType) =>
                new Date(acc?.lastUpdateTime).getTime() >
                new Date(condition?.lastUpdateTime).getTime()
                  ? acc
                  : condition,
              {},
            );
            if (latestCondition?.type) {
              setData({
                type: latestCondition.type,
                status: latestCondition.status,
                message: latestCondition.message,
              });
              return;
            }
          }
          setData({
            state: 'Ready',
            message: 'All manager conditions are true',
          });
          return;
        } catch (error) {
          if (error instanceof Error) {
            setError(error);
          }
        }
      }

      fetchResource();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manager]);

  return { data, error };
}

// A community module is "installed" once its operator is present, which does not
// imply a CR instance exists on the cluster — probe each and map name → live CR.
export const useModulesLiveResources = (
  installedModules: { name: string; resource?: any }[],
  loading?: boolean,
  pollingInterval?: number,
): Map<string, any> => {
  const fetch = useFetch();
  const populateWithNamespace = usePopulateWithNamespace();
  const [liveResources, setLiveResources] = useState<Map<string, any>>(
    new Map(),
  );

  // Stable dependency: re-probe only when the modules (by name + CR identity)
  // actually change, not on every render's new array reference.
  const modulesKey = useMemo(
    () =>
      JSON.stringify(
        (installedModules ?? []).map((module) => ({
          name: module?.name,
          kind: module?.resource?.kind,
          apiVersion: module?.resource?.apiVersion,
          resourceName: module?.resource?.metadata?.name,
          namespace: module?.resource?.metadata?.namespace,
        })),
      ),
    [installedModules],
  );

  useEffect(() => {
    let cancelled = false;

    async function checkLiveResources() {
      if (loading || !installedModules?.length) {
        if (!cancelled) setLiveResources(new Map());
        return;
      }

      const found = new Map<string, any>();
      await Promise.allSettled(
        installedModules.map(async (module) => {
          if (!module?.resource || !module?.name) return;
          // populateWithNamespace returns false when scope can't be resolved
          // (e.g. the CRD is gone) — treat that as "no live resource".
          const populated = await populateWithNamespace(module.resource);
          if (populated === false) return;
          const liveResource = await fetchLiveResource(fetch, populated);
          if (liveResource) found.set(module.name, liveResource);
        }),
      );

      if (!cancelled) setLiveResources(found);
    }

    checkLiveResources();

    let handle: ReturnType<typeof setVisibleInterval> | undefined;
    if (pollingInterval) {
      handle = setVisibleInterval(checkLiveResources, pollingInterval);
    }

    return () => {
      cancelled = true;
      clearVisibleInterval(handle);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modulesKey, loading, pollingInterval]);

  return liveResources;
};

export function useGetAllSourceYAMLModuleTemplates(sourceURLs: string[]) {
  const post = usePost();
  const [resources, setResources] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const filterResources = (resources: any) => {
    return (resources || []).filter(
      (resource: any) =>
        resource?.kind === 'ModuleTemplate' ||
        (resource?.kind === 'CustomResourceDefinition' &&
          resource?.metadata?.name ===
            'moduletemplates.operator.kyma-project.io'),
    );
  };

  useEffect(() => {
    const validURLs = sourceURLs.filter((url) => url?.endsWith('.yaml'));
    if (!validURLs.length) {
      setResources([]);
      return;
    }

    let cancelled = false;
    setLoading(true);
    Promise.allSettled(
      validURLs.map((url) =>
        retryOnError(() => postForCommunityResources(post, url)),
      ),
    ).then((results) => {
      if (cancelled) return;
      const allResources = results
        .filter((r) => r.status === 'fulfilled')
        .flatMap((r) =>
          filterResources((r as PromiseFulfilledResult<any>).value),
        );
      setResources(allResources);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceURLs.join(',')]);

  return { resources, loading };
}

export function useGetYAMLModuleTemplates(sourceURL: string) {
  const { t } = useTranslation();
  const post = usePost();
  const [resources, setResources] = useState([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const filterResources = (resources: any) => {
    return (resources || []).filter(
      (resource: any) =>
        resource?.kind === 'ModuleTemplate' ||
        (resource?.kind === 'CustomResourceDefinition' &&
          resource?.metadata?.name ===
            'moduletemplates.operator.kyma-project.io'),
    );
  };

  useEffect(() => {
    setLoading(true);
    if (!sourceURL) {
      setResources([]);
      setError(null);
      setLoading(false);

      return;
    }

    if (sourceURL.endsWith('.yaml')) {
      let cancelled = false;
      (async function () {
        setLoading(true);
        try {
          const allResources = await retryOnError(() =>
            postForCommunityResources(post, sourceURL),
          );
          if (cancelled) return;
          const allowedToApply = filterResources(allResources);
          const formatted = allowedToApply?.map((r: any) => {
            return { value: r };
          });

          setError(null);

          setResources(formatted);
        } catch (e) {
          if (!cancelled && e instanceof HttpError) {
            setResources([]);
            setError(t('modules.community.messages.source-yaml-invalid-url'));
          }
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
      return () => {
        cancelled = true;
      };
    } else {
      setResources([]);

      setError(t('modules.community.messages.source-yaml-invalid-url'));
      setLoading(false);
    }
  }, [sourceURL]); // eslint-disable-line react-hooks/exhaustive-deps

  return { resources, error, loading };
}

export function useModuleTemplateCRDExists() {
  const { data, loading } = useGet(
    '/apis/apiextensions.k8s.io/v1/customresourcedefinitions/moduletemplates.operator.kyma-project.io',
  );
  return { exists: !!data, loading };
}
