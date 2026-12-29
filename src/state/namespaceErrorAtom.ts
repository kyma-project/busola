import { atom } from 'jotai';
import { unwrap } from 'jotai/utils';
import { getFetchFn } from './utils/getFetchFn';

// Keep the namespace check tied to the same cluster and credentials as OpenAPI.
// A pending request must not report an error from the previous session.
export function createNamespaceErrorAtom(namespaceId: string) {
  const relativeUrl =
    namespaceId === '-all-'
      ? '/api/v1/namespaces'
      : `/api/v1/namespaces/${namespaceId}`;

  const request = atom(async (get, { signal }) => {
    const fetchFn = getFetchFn(get);
    if (!fetchFn) return null;

    const abortController = new AbortController();
    signal.addEventListener('abort', () => abortController.abort(), {
      once: true,
    });

    try {
      await fetchFn({ relativeUrl, abortController });
      return null;
    } catch (error) {
      return error;
    }
  });
  request.debugLabel = 'namespaceRequestAtom';

  const error = unwrap(request, () => null);
  error.debugLabel = 'namespaceErrorAtom';
  return error;
}
