export const cluster = {
  config: { storage: 'localStorage' },
  contextName: 'perf',
  currentContext: {
    namespace: 'default',
    cluster: { name: 'perf', cluster: { server: 'https://perf.invalid' } },
    user: { name: 'perf', user: { token: 'fake-performance-fixture-token' } },
  },
  kubeconfig: {
    apiVersion: 'v1',
    kind: 'Config',
    'current-context': 'perf',
    contexts: [{ name: 'perf', context: { cluster: 'perf', user: 'perf' } }],
    clusters: [{ name: 'perf', cluster: { server: 'https://perf.invalid' } }],
    users: [
      { name: 'perf', user: { token: 'fake-performance-fixture-token' } },
    ],
  },
};

export const createFlows = (items) => [
  {
    id: 'native-list-to-details',
    path: '/cluster/perf/namespaces/default/configmaps',
    name: 'perf-map-0000',
    markers: ['native-ready-0000'],
  },
  {
    id: 'extension-list-to-details',
    path: '/cluster/perf/namespaces/default/perfitems',
    name: 'perf-item-0000',
    markers: ['extension-ready-0000', `Related resources: ${items}`],
  },
];

export const extension = {
  general: {
    name: 'Performance Items',
    urlPath: 'perfitems',
    category: 'Custom Resources',
    scope: 'namespace',
    resource: { group: 'perf.busola.io', version: 'v1', kind: 'PerfItem' },
    features: { actions: { disableCreate: true, disableDelete: true } },
  },
  list: [{ name: 'State', source: 'spec.state', widget: 'Text' }],
  details: {
    body: [
      { name: 'Resolved value', source: 'spec.value', widget: 'Text' },
      {
        name: 'Related resources',
        source: "'Related resources: ' & $count($related().items)",
        widget: 'Text',
      },
    ],
  },
  dataSources: {
    related: {
      resource: { kind: 'ConfigMap', version: 'v1', namespace: 'default' },
    },
  },
};

export function createFixtureApi(count) {
  const list = (kind, items) => ({
    apiVersion: 'v1',
    kind: `${kind}List`,
    items,
  });
  const metadata = (name) => ({
    name,
    namespace: 'default',
    uid: `uid-${name}`,
    resourceVersion: '1',
    creationTimestamp: '2026-01-01T00:00:00Z',
  });
  const maps = Array.from({ length: count }, (_, i) => {
    const suffix = String(i).padStart(4, '0');
    return {
      apiVersion: 'v1',
      kind: 'ConfigMap',
      metadata: metadata(`perf-map-${suffix}`),
      data: { value: `native-ready-${suffix}` },
    };
  });
  const resources = maps.map((map, i) => ({
    apiVersion: 'perf.busola.io/v1',
    kind: 'PerfItem',
    metadata: metadata(`perf-item-${String(i).padStart(4, '0')}`),
    spec: {
      value: `extension-ready-${String(i).padStart(4, '0')}`,
      state: 'Ready',
    },
  }));
  const schema = (group, kind) => ({
    type: 'object',
    'x-kubernetes-group-version-kind': [{ group, version: 'v1', kind }],
    properties: {
      apiVersion: { type: 'string' },
      kind: { type: 'string' },
      metadata: { type: 'object', additionalProperties: true },
      data: { type: 'object', additionalProperties: { type: 'string' } },
      spec: { type: 'object', additionalProperties: true },
    },
  });
  const discovery = (group, names) => ({
    apiVersion: 'apidiscovery.k8s.io/v2',
    kind: 'APIGroupDiscoveryList',
    items: [
      {
        metadata: { name: group },
        versions: [
          { version: 'v1', resources: names.map((resource) => ({ resource })) },
        ],
      },
    ],
  });

  return (url, method, aggregated = false) => {
    const path = url.pathname;
    if (method === 'POST' && path.endsWith('/selfsubjectrulesreviews')) {
      return {
        status: {
          resourceRules: [{ apiGroups: ['*'], resources: ['*'], verbs: ['*'] }],
          nonResourceRules: [],
          incomplete: false,
        },
      };
    }
    if (method === 'POST' && path.endsWith('/selfsubjectaccessreviews')) {
      return { status: { allowed: true } };
    }
    if (method !== 'GET' && method !== 'HEAD') return undefined;
    if (path === '/version')
      return { major: '1', minor: '35', gitVersion: 'v1.35.0' };
    if (path === '/api')
      return aggregated
        ? discovery('', ['configmaps', 'namespaces'])
        : { versions: ['v1'] };
    if (path === '/apis')
      return aggregated
        ? discovery('perf.busola.io', ['perfitems'])
        : {
            groups: [
              {
                name: 'perf.busola.io',
                preferredVersion: {
                  version: 'v1',
                  groupVersion: 'perf.busola.io/v1',
                },
                versions: [
                  { version: 'v1', groupVersion: 'perf.busola.io/v1' },
                ],
              },
            ],
          };
    if (path === '/openapi/v2')
      return {
        swagger: '2.0',
        info: { title: 'Performance fixture', version: '1' },
        paths: {
          '/api/v1/configmaps': {},
          '/api/v1/namespaces': {},
          '/apis/perf.busola.io/v1/perfitems': {},
        },
        definitions: {
          ConfigMap: schema('', 'ConfigMap'),
          PerfItem: schema('perf.busola.io', 'PerfItem'),
        },
      };
    if (path.endsWith('/customresourcedefinitions'))
      return list('CustomResourceDefinition', []);
    if (path.endsWith('/configmaps/busola-config')) return { data: {} };
    if (url.searchParams.has('labelSelector')) return list('ConfigMap', []);
    if (/\/(configmaps|perfitems)$/.test(path))
      return list('Resource', path.endsWith('configmaps') ? maps : resources);
    const name = path.split('/').at(-1);
    if (name.startsWith('perf-map-'))
      return maps.find((map) => map.metadata.name === name);
    if (name.startsWith('perf-item-'))
      return resources.find((resource) => resource.metadata.name === name);
    if (path.endsWith('/namespaces'))
      return list('Namespace', [
        {
          apiVersion: 'v1',
          kind: 'Namespace',
          metadata: { name: 'default' },
          status: { phase: 'Active' },
        },
      ]);
    if (path.endsWith('/namespaces/default'))
      return {
        apiVersion: 'v1',
        kind: 'Namespace',
        metadata: { name: 'default' },
        status: { phase: 'Active' },
      };
    return list('Resource', []);
  };
}
