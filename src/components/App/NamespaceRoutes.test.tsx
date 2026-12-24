import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { MemoryRouter, Route, Routes } from 'react-router';

import { authDataAtom } from 'state/authDataAtom';
import { isFormOpenAtom } from 'state/formOpenAtom';
import { renewingAtom } from 'state/renewingAtom';
import { isResourceEditedAtom } from 'state/resourceEditedAtom';
import NamespaceRoutes from './NamespaceRoutes';

const { getNamespace } = vi.hoisted(() => ({ getNamespace: vi.fn() }));

vi.mock('state/utils/getFetchFn', () => ({
  getFetchFn: (get: import('jotai').Getter) => {
    get(authDataAtom);
    return getNamespace;
  },
}));
vi.mock('state/authDataAtom', async () => ({
  authDataAtom: (await import('jotai')).atom({ token: 'jwt' }),
}));
vi.mock('state/openapi/openapiAtom', async () => ({
  openapiAtom: (await import('jotai')).atom({ state: 'hasData', data: {} }),
}));
vi.mock('state/navigation/extensionsAtom', async () => ({
  extensionsAtom: (await import('jotai')).atom([]),
}));
vi.mock('resources', () => ({
  resourceRoutesNamespaced: <Route path="configmaps" element={<input />} />,
}));
vi.mock('resources/other', () => ({ otherRoutesNamespaced: null }));
vi.mock('./ExtensibilityRoutes', () => ({
  createExtensibilityRoutes: vi.fn(),
}));
vi.mock('./IncorrectPath', () => ({ IncorrectPath: () => 'Incorrect path' }));

function renderNamespace() {
  const store = createStore();
  const view = (
    <Provider store={store}>
      <MemoryRouter
        initialEntries={['/cluster/foo/namespaces/default/configmaps']}
      >
        <Routes>
          <Route
            path="/cluster/:cluster/namespaces/:namespaceId/*"
            element={<NamespaceRoutes />}
          />
        </Routes>
      </MemoryRouter>
    </Provider>
  );

  const { unmount } = render(view);
  return { store, unmount };
}

describe('NamespaceRoutes', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reports a missing namespace on 404', async () => {
    getNamespace.mockRejectedValue({ code: 404 });
    renderNamespace();

    expect(await screen.findByText('Incorrect path')).toBeInTheDocument();
  });

  it('keeps edits mounted and waits for discard before retrying', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    getNamespace.mockRejectedValue({ code: 502 });
    const { store } = renderNamespace();
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'draft' } });
    store.set(isFormOpenAtom, { formOpen: true });
    store.set(isResourceEditedAtom, { isEdited: true });

    fireEvent.click(await screen.findByText('common.buttons.retry'));

    expect(screen.getByRole('textbox')).toBe(input);
    expect(input).toHaveValue('draft');
    expect(store.get(isFormOpenAtom).leavingForm).toBe(true);
    expect(reload).not.toHaveBeenCalled();

    store.get(isResourceEditedAtom).discardAction?.();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it.each([false, true])(
    'only cancels its own pending retry on unmount (newer action: %s)',
    async (replaced) => {
      getNamespace.mockRejectedValue({ code: 503 });
      const { store, unmount } = renderNamespace();
      store.set(isFormOpenAtom, { formOpen: true });
      store.set(isResourceEditedAtom, { isEdited: true });

      fireEvent.click(await screen.findByText('common.buttons.retry'));
      expect(store.get(isFormOpenAtom).leavingForm).toBe(true);

      const nextAction = replaced ? vi.fn() : undefined;
      if (nextAction) {
        store.set(isResourceEditedAtom, {
          isEdited: true,
          discardAction: nextAction,
        });
      }
      unmount();

      expect(store.get(isFormOpenAtom).leavingForm).toBe(replaced);
      expect(store.get(isResourceEditedAtom)).toEqual({
        isEdited: true,
        discardAction: nextAction,
      });
    },
  );

  it('rechecks the namespace after renewal with an unchanged token', async () => {
    getNamespace.mockRejectedValueOnce({ code: 502 });
    const pending = Promise.withResolvers<void>();
    getNamespace.mockReturnValue(pending.promise);
    const { store } = renderNamespace();
    await screen.findByText('common.buttons.retry');

    act(() => store.set(renewingAtom, true));
    act(() => {
      store.set(authDataAtom, { token: 'jwt' });
      store.set(renewingAtom, false);
    });

    expect(getNamespace).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('common.buttons.retry')).not.toBeInTheDocument();

    await act(async () => pending.resolve());
    expect(screen.queryByText('common.buttons.retry')).not.toBeInTheDocument();
  });

  it('lets Escape reach the next dialog after the warning closes', async () => {
    getNamespace.mockRejectedValue({ code: 502 });
    renderNamespace();
    await screen.findByText('common.buttons.retry');

    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByText('common.buttons.retry')).not.toBeInTheDocument();

    const onKeyDown = vi.fn();
    document.addEventListener('keydown', onKeyDown, { once: true });
    fireEvent.keyDown(document.body, { key: 'Escape' });
    document.removeEventListener('keydown', onKeyDown);

    expect(onKeyDown).toHaveBeenCalledTimes(1);
  });
});
