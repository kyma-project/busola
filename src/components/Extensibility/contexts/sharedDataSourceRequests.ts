import type { FetchFn } from 'shared/hooks/BackendAPI/useFetch';
import {
  clearVisibleInterval,
  setVisibleInterval,
  VisibleIntervalHandle,
} from 'shared/utils/visibleInterval';

export const REFETCH_INTERVAL = 6000;

export type ResponseListener = (response: Promise<any>) => void;

type SharedRequest = {
  url: string;
  fetch: FetchFn;
  latest: Promise<any>;
  listeners: Set<ResponseListener>;
  timer?: VisibleIntervalHandle;
};

// Extensions on one page often read the same URL through different data
// sources, so each URL is fetched once per cycle and the response is shared.
const requests = new Map<string, SharedRequest>();

function load(request: SharedRequest) {
  request.latest = request
    .fetch({ relativeUrl: request.url })
    .then((response) => response?.json());
  // every listener handles the error itself
  request.latest.catch(() => {});
  return request.latest;
}

function reload(request: SharedRequest) {
  const latest = load(request);
  request.listeners.forEach((listener) => listener(latest));
}

// Fetches the URL again right away and hands the response to every listener.
export function refreshRequest(key: string) {
  const request = requests.get(key);
  if (request) reload(request);
}

// Returns the latest response for the URL and calls the listener with every
// later one. `fresh` requests a new response for all listeners of the URL.
export function subscribeToRequest(
  key: string,
  url: string,
  fetch: FetchFn,
  listener: ResponseListener,
  fresh = false,
) {
  let request = requests.get(key);
  if (!request) {
    const created: SharedRequest = {
      url,
      fetch,
      latest: Promise.resolve(),
      listeners: new Set(),
    };
    load(created);
    created.timer = setVisibleInterval(() => reload(created), REFETCH_INTERVAL);
    requests.set(key, created);
    request = created;
  } else {
    request.fetch = fetch;
    if (fresh) reload(request);
  }
  request.listeners.add(listener);

  const subscribed = request;
  return {
    response: subscribed.latest,
    unsubscribe: () => {
      subscribed.listeners.delete(listener);
      if (!subscribed.listeners.size && requests.get(key) === subscribed) {
        clearVisibleInterval(subscribed.timer);
        requests.delete(key);
      }
    },
  };
}
