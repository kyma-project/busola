import pluralize from 'pluralize';
import {
  createContext,
  FC,
  JSX,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useAtomValue } from 'jotai';

import { useFetch } from 'shared/hooks/BackendAPI/useFetch';
import jp from 'jsonpath';
import { jsonataWrapper } from '../helpers/jsonataWrapper';
import { activeNamespaceIdAtom } from 'state/activeNamespaceIdAtom';
import { useObjectState } from 'shared/useObjectState';
import { resourcesConditionsAtom } from 'state/resourceConditionsAtom';
import { clusterAtom } from 'state/clusterAtom';
import { refreshRequest, subscribeToRequest } from './sharedDataSourceRequests';

export interface Resource {
  metadata: {
    name: string;
    namespace: string;
    labels: { [key: string]: string };
    annotations: { [key: string]: string };
    [key: string]: any;
  };
  spec: {
    [key: string]: any;
  };
}

export interface StoreItem {
  loading: boolean;
  error: Error | null;
  data: any;
  firstFetch: any;
}

export interface Store {
  [key: string]: StoreItem;
}

export interface DataSource {
  resource: {
    kind: string;
    group: string;
    version: string;
    namespace: string;
    name: string;
  };
  ownerLabelSelectorPath: string;
  filter: string;
}

export interface DataSources {
  [key: string]: DataSource;
}

interface Subscription {
  key: string;
  rootName?: string;
  filter?: string;
  unsubscribe: () => void;
}

export interface DataSourcesContextType {
  store: Store;
  dataSources: DataSources;
  getRelatedResourceInPath: (path: string) => string | undefined;
  requestRelatedResource: (resource: Resource, dataSourceName: string) => any;
  refetchDataSource: (dataSourceName: string) => void;
}

export const DataSourcesContext = createContext<DataSourcesContextType>(
  {} as DataSourcesContextType,
);

interface Props {
  dataSources: DataSources;
  children: JSX.Element;
}

export const DataSourcesContextProvider: FC<Props> = ({
  children,
  dataSources,
}) => {
  const fetch = useFetch();
  // store
  const [store, updateStore] = useObjectState<Store>();
  // safer than useState for concurrency - we don't want to duplicate the requests
  const subscriptions = useRef<Record<string, Subscription>>({});
  const fallbackNamespace = useAtomValue(activeNamespaceIdAtom);
  const clusterName = useAtomValue(clusterAtom)?.name;
  const stateConditions = useAtomValue(resourcesConditionsAtom);
  const [refetchSource, setRefetchSource] = useState('');

  const findUpdatedName = (conditionsArr: string[], storeArr: string[]) => {
    return conditionsArr.find((item) => storeArr.includes(item));
  };

  useEffect(
    () => () => {
      Object.values(subscriptions.current).forEach((s) => s.unsubscribe());
      subscriptions.current = {};
    },
    [],
  );
  // Condition changes refetch on the source's next read; refetchDataSource refetches immediately.
  useEffect(
    () => () => {
      if (stateConditions && store) {
        const updatedSourceName = findUpdatedName(
          Object.keys(stateConditions),
          Object.keys(store),
        );
        if (updatedSourceName && !refetchSource) {
          setRefetchSource(updatedSourceName);
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stateConditions, refetchSource],
  );

  const buildUrl = (
    dataSource: DataSource,
    resource: Resource = {} as Resource,
  ) => {
    const {
      resource: { group, kind, version, name },
      ownerLabelSelectorPath,
    } = dataSource;
    let {
      resource: { namespace },
    } = dataSource;
    if (typeof namespace === 'undefined') {
      namespace = resource?.metadata?.namespace || fallbackNamespace;
    }

    const namespacePart = namespace ? `/namespaces/${namespace}` : '';
    const resourceType = pluralize(kind).toLowerCase();

    let labelSelector = '';
    if (ownerLabelSelectorPath) {
      const ownerLabels = jp.value(resource, ownerLabelSelectorPath);
      labelSelector =
        '?labelSelector=' +
        Object.entries(ownerLabels || {})
          ?.map(([key, value]) => `${key}=${value}`)
          .join(',');
    }

    const apiGroup = group ? `apis/${group}` : 'api';
    let url =
      namespace === '-all-'
        ? `/${apiGroup}/${version}/${resourceType}`
        : `/${apiGroup}/${version}${namespacePart}/${resourceType}`;
    if (labelSelector) {
      url += labelSelector;
    } else if (name) {
      url += '/' + name;
    }
    return url;
  };

  const applyResponse = async (
    response: Promise<any>,
    dataSource: DataSource,
    dataSourceName: string,
    resource: Resource,
  ) => {
    try {
      const { filter } = dataSource;
      // shared with other data sources that read the same URL, so never changed
      let data = await response;

      if (filter) {
        const expression = jsonataWrapper(filter);
        expression.assign('root', resource);
        if (data.items) {
          // Await each filter result
          const filteredItems = [];
          for (const item of data.items) {
            expression.assign('item', item);
            if (await expression.evaluate({})) {
              filteredItems.push(item);
            }
          }
          data = { ...data, items: filteredItems };
        } else {
          expression.assign('item', data);
          if (!(await expression.evaluate({}))) {
            data = null;
          }
        }
      }

      if (data && !data.namespace) {
        data = { ...data, namespace: dataSource.resource.namespace };
      }
      updateStore(dataSourceName, {
        loading: false,
        error: null,
        data,
      });
      return data;
    } catch (e) {
      updateStore(dataSourceName, {
        loading: false,
        error: e,
        data: { error: e },
      });
    }
  };

  const getRelatedResourceInPath = useCallback(
    (path: string) =>
      Object.keys(dataSources).find((dataSourceName) =>
        path.startsWith('$' + dataSourceName),
      ),
    [dataSources],
  );

  // fetch a source again right away (e.g. after a delete, so the list drops the
  // row instead of waiting for the next poll); every reader of its URL updates
  const refetchDataSource = useCallback((dataSourceName: string) => {
    const current = subscriptions.current[dataSourceName];
    if (current) refreshRequest(current.key);
  }, []);

  const requestRelatedResource = (resource: any, dataSourceName: string) => {
    const dataSource = dataSources[dataSourceName];
    let url = '';
    let urlError: unknown;
    try {
      url = buildUrl(dataSource, resource);
    } catch (e) {
      urlError = e;
    }
    const key = urlError
      ? `invalid:${dataSourceName}`
      : `${clusterName}:${url}`;
    const current = subscriptions.current[dataSourceName];
    const refetch = refetchSource === dataSourceName;

    if (
      refetch ||
      !current ||
      current.key !== key ||
      current.rootName !== resource?.metadata?.name ||
      current.filter !== dataSource?.filter
    ) {
      const { response, unsubscribe } = urlError
        ? { response: Promise.reject(urlError), unsubscribe: () => {} }
        : subscribeToRequest(
            key,
            url,
            fetch,
            (latest) =>
              applyResponse(latest, dataSource, dataSourceName, resource),
            refetch,
          );
      // after subscribing, so a URL that stays the same isn't stopped and fetched again
      current?.unsubscribe();
      subscriptions.current[dataSourceName] = {
        key,
        rootName: resource?.metadata?.name,
        filter: dataSource?.filter,
        unsubscribe,
      };

      const firstFetch = applyResponse(
        response,
        dataSource,
        dataSourceName,
        resource,
      );
      updateStore(dataSourceName, {
        loading: true,
        data: { loading: true },
        firstFetch,
      });

      if (refetchSource) {
        setRefetchSource('reFetched');
      }
      return firstFetch;
    } else if (store?.[dataSourceName]?.loading) {
      return store?.[dataSourceName]?.firstFetch;
    } else {
      return store?.[dataSourceName]?.data;
    }
  };

  const contextValue: DataSourcesContextType = {
    store,
    dataSources,
    getRelatedResourceInPath,
    requestRelatedResource,
    refetchDataSource,
  };

  return (
    <DataSourcesContext.Provider value={contextValue}>
      {children}
    </DataSourcesContext.Provider>
  );
};
