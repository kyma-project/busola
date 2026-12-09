import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

// setupTests.js mocks this module globally as empty; test the real hook here.
vi.unmock('hooks/useGetSchema');

vi.mock('components/App/resourceSchemas/resourceSchemaWorkerApi', () => ({
  addWorkerListener: vi.fn(),
  addWorkerErrorListener: vi.fn(),
  sendWorkerMessage: vi.fn(),
  isWorkerAvailable: true,
}));

vi.mock('state/schemaWorkerStatusAtom', async () => {
  const { atom } = await import('jotai');
  return {
    schemaWorkerStatusAtom: atom({
      areSchemasComputed: true,
      schemasError: false,
    }),
  };
});

import {
  addWorkerListener,
  addWorkerErrorListener,
} from 'components/App/resourceSchemas/resourceSchemaWorkerApi';
import { useGetResourceSchemas } from 'hooks/useGetSchema';

const resources = {
  pod: { group: '', version: 'v1', kind: 'Pod' },
  deployment: { group: 'apps', version: 'v1', kind: 'Deployment' },
};

describe('useGetResourceSchemas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // Regression: the error callbacks used mapValues(resources).map(...), which
  // calls .map() on an object and throws instead of clearing loading.
  it('clears loading without throwing when the worker reports a custom error', () => {
    const { result } = renderHook(() => useGetResourceSchemas(resources));
    expect(result.current.loading).toBe(true);

    const onCustomError = addWorkerListener.mock.calls.find(
      ([event]) => event === 'customError',
    )?.[1];
    expect(onCustomError).toBeInstanceOf(Function);

    const workerError = new Error('schema worker failed');
    expect(() => act(() => onCustomError(workerError))).not.toThrow();

    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBe(workerError);
  });

  it('clears loading without throwing when the worker itself errors', () => {
    const { result } = renderHook(() => useGetResourceSchemas(resources));

    const onWorkerError = addWorkerErrorListener.mock.calls[0]?.[0];
    expect(onWorkerError).toBeInstanceOf(Function);

    const workerError = new Error('worker crashed');
    expect(() => act(() => onWorkerError(workerError))).not.toThrow();

    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBe(workerError);
  });
});
