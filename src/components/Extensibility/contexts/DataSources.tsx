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
import {
  clearVisibleInterval,
  setVisibleInterval,
} from 'shared/utils/visibleInterval';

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

export interface DataSourcesDict {
  [key: string]: any;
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
  const dataSourcesDict = useRef<DataSourcesDict>({});
  // refetch intervals
  const intervals = useRef<ReturnType<typeof setVisibleInterval>[]>([]);
  const fallbackNamespace = useAtomValue(activeNamespaceIdAtom);
  const stateConditions = useAtomValue(resourcesConditionsAtom);
  const [refetchSource, setRefetchSource] = useState('');

  const findUpdatedName = (conditionsArr: string[], storeArr: string[]) => {
    return conditionsArr.find((item) => storeArr.includes(item));
  };

  // clear timeouts on component unmount

  useEffect(() => () => intervals.current.forEach(clearVisibleInterval), []);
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

  const fetchResource = async (
    dataSource: DataSource,
    dataSourceName: string,
    resource: Resource,
  ) => {
    try {
      const { filter } = dataSource;

      const relativeUrl = buildUrl(dataSource, resource);
      const response = await fetch({ relativeUrl });
      let data = await response?.json();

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
          data.items = filteredItems;
        } else {
          expression.assign('item', data);
          if (!(await expression.evaluate({}))) {
            data = null;
          }
        }
      }

      if (data && !data.namespace) {
        data.namespace = dataSource.resource.namespace;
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

  // force an out-of-band refetch of a single source (e.g. right after a delete,
  // so the list drops the row instead of waiting for the next poll tick)
  const refetchDataSource = useCallback(
    (dataSourceName: string) => setRefetchSource(dataSourceName),
    [],
  );

  const requestRelatedResource = (resource: any, dataSourceName: string) => {
    const dataSource = dataSources[dataSourceName];

    if (
      refetchSource === dataSourceName ||
      !dataSourcesDict.current[dataSourceName] ||
      dataSourcesDict.current[dataSourceName].rootName !==
        resource?.metadata?.name ||
      dataSourcesDict.current[dataSourceName]?.filter !== dataSource?.filter
    ) {
      // mark dataSource as fetched
      dataSourcesDict.current[dataSourceName] = {
        rootName: resource?.metadata?.name,
        filter: dataSource?.filter,
      };

      const firstFetch = fetchResource(dataSource, dataSourceName, resource);
      updateStore(dataSourceName, {
        loading: true,
        data: { loading: true },
        firstFetch,
      });

      const REFETCH_INTERVAL = 6000;
      intervals.current.forEach(clearVisibleInterval);
      intervals.current.push(
        setVisibleInterval(
          () => fetchResource(dataSource, dataSourceName, resource),
          REFETCH_INTERVAL,
        ),
      );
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
