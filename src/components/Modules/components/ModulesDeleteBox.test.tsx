import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { ColumnLayoutState } from 'state/columnLayoutAtom';
import { ModulesDeleteBox } from './ModulesDeleteBox';

const moduleUrls = ['/apis/example.com/v1/apples/a'];
const mockGetCommunityResources = vi.fn(async () => moduleUrls);
const mockDeleteResources = vi.fn();
vi.mock('../deleteModulesHelpers', async (importOriginal) => ({
  ...(await importOriginal()),
  deleteResources: (...args: unknown[]) => mockDeleteResources(...args),
  getCommunityResources: () => mockGetCommunityResources(),
  getCommunityResourceUrls: async (resources: string[]) => resources,
}));

const mockNotification = { notifySuccess: vi.fn(), notifyError: vi.fn() };
vi.mock('shared/contexts/NotificationContext', () => ({
  useNotification: () => mockNotification,
}));

const mockNavigate = vi.fn();
vi.mock('react-router', async (importOriginal) => ({
  ...(await importOriginal()),
  useNavigate: () => mockNavigate,
}));

vi.mock('state/navigation/allNodesAtom', async () => {
  const { atom } = await import('jotai');
  return { allNodesAtomSync: atom([]) };
});

vi.mock('hooks/useUrl', () => ({
  useUrl: () => ({
    clusterUrl: (path: string) => `/cluster/c/${path}`,
    namespaceUrl: (path: string) => `/cluster/c/namespaces/ns/${path}`,
  }),
}));

const flush = () => act(() => new Promise((r) => setTimeout(r, 0)));

const currentLayout: ColumnLayoutState = {
  layout: 'TwoColumnsMidExpanded',
  startColumn: { resourceType: 'kymas', resourceName: null },
  midColumn: { resourceType: 'apples', resourceName: 'apple' },
  endColumn: null,
  showCreate: null,
  showEdit: null,
};

// Starts uninstalling the community module "apple" from its details;
// the delete requests stay pending until finishDelete().
async function startDelete() {
  window.history.replaceState(
    {},
    '',
    '/cluster/c/kymamodules/apple?layout=TwoColumnsMidExpanded',
  );
  let resolveDelete: () => void = () => {};
  mockDeleteResources.mockReturnValue(
    new Promise<void>((r) => (resolveDelete = r)),
  );
  const DeleteMessageBox = vi.fn((_props: any) => null);
  const setLayoutColumn = vi.fn();

  render(
    <ModulesDeleteBox
      DeleteMessageBox={DeleteMessageBox}
      moduleTemplates={{ items: [] }}
      selectedModules={[{ name: 'apple' }]}
      chosenModuleIndex={0}
      kymaResource={null}
      detailsOpen
      isCommunity
      namespaced={false}
      showDeleteDialog
      performDelete={vi.fn()}
      performCancel={vi.fn()}
      setLayoutColumn={setLayoutColumn}
      setChosenModuleIndex={vi.fn()}
    />,
  );
  await flush();
  act(() => DeleteMessageBox.mock.lastCall?.[0].deleteFn());

  const finishDelete = async () => {
    resolveDelete();
    await flush();
  };

  return { setLayoutColumn, finishDelete };
}

describe('ModulesDeleteBox', () => {
  afterEach(() => {
    window.history.replaceState({}, '', '/');
    mockGetCommunityResources.mockReset().mockResolvedValue(moduleUrls);
    mockNotification.notifySuccess.mockReset();
    mockNotification.notifyError.mockReset();
    mockDeleteResources.mockReset();
    mockNavigate.mockReset();
  });

  it('goes back to the modules list after uninstalling the open module', async () => {
    const { setLayoutColumn, finishDelete } = await startDelete();

    await finishDelete();

    expect(mockNavigate).toHaveBeenCalledWith('/cluster/c/kymamodules');
    const update = setLayoutColumn.mock.lastCall?.[0];
    expect(update(currentLayout)).toEqual({
      ...currentLayout,
      layout: 'OneColumn',
      startColumn: null,
      midColumn: null,
      endColumn: null,
    });
  });

  it('stays on the page users navigated to while the delete requests are running', async () => {
    const { setLayoutColumn, finishDelete } = await startDelete();

    window.history.pushState({}, '', '/cluster/c/overview');
    await finishDelete();

    expect(mockNavigate).not.toHaveBeenCalled();
    expect(setLayoutColumn).not.toHaveBeenCalled();
  });

  it('waits for the list of module resources before it deletes them', async () => {
    let finishDownload: (urls: string[]) => void = () => {};
    mockGetCommunityResources.mockReturnValue(
      new Promise((resolve) => (finishDownload = resolve)),
    );
    const { finishDelete } = await startDelete();

    await finishDelete();
    expect(mockDeleteResources).not.toHaveBeenCalled();
    expect(mockNotification.notifySuccess).not.toHaveBeenCalled();

    finishDownload(moduleUrls);
    await flush();
    expect(mockDeleteResources).toHaveBeenCalledWith(
      expect.anything(),
      moduleUrls,
    );
    expect(mockNotification.notifySuccess).toHaveBeenCalledTimes(1);
  });

  it('reports an error and deletes nothing when the list cannot be downloaded', async () => {
    mockGetCommunityResources.mockRejectedValue(new Error('Bad gateway'));
    const { finishDelete } = await startDelete();
    await finishDelete();

    expect(mockDeleteResources).not.toHaveBeenCalled();
    expect(mockNotification.notifySuccess).not.toHaveBeenCalled();
    expect(mockNotification.notifyError).toHaveBeenCalledTimes(1);
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});
