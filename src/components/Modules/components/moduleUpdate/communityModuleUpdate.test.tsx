import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { renderFinished } from '@ui5/webcomponents-base';

const { ModuleTemplatesCtx, CommunityModuleCtx, postMock, deleteMock } =
  vi.hoisted(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createContext } = require('react') as typeof import('react');
    return {
      ModuleTemplatesCtx: createContext<any>({}),
      CommunityModuleCtx: createContext<any>({}),
      postMock: vi.fn(),
      deleteMock: vi.fn(),
    };
  });

vi.mock('react-i18next', async () => {
  const actual: any = await vi.importActual('react-i18next');
  return {
    ...actual,
    useTranslation: () => ({ t: (key: string) => key }),
    Trans: ({ i18nKey }: any) => i18nKey,
  };
});

const notifySuccessMock = vi.fn();
const notifyErrorMock = vi.fn();
vi.mock('shared/contexts/NotificationContext', () => ({
  useNotification: () => ({
    notifySuccess: notifySuccessMock,
    notifyError: notifyErrorMock,
  }),
}));

vi.mock('jotai', async () => {
  const actual: any = await vi.importActual('jotai');
  return {
    ...actual,
    useAtomValue: () => [
      { resourceType: 'deployments', namespaced: true },
      { resourceType: 'moduletemplates', namespaced: true },
    ],
  };
});

vi.mock('shared/hooks/BackendAPI/usePost', () => ({
  usePost: () => postMock,
}));
vi.mock('shared/hooks/BackendAPI/useMutation', () => ({
  useUpdate: () => vi.fn(),
  useDelete: () => deleteMock,
}));
vi.mock('shared/hooks/BackendAPI/useGet', () => ({
  useSingleGet: () => () => Promise.reject(new Error('Not found')),
}));

vi.mock('components/Modules/providers/ModuleTemplatesProvider', () => ({
  ModuleTemplatesContext: ModuleTemplatesCtx,
}));
vi.mock(
  'components/Modules/community/providers/CommunityModuleProvider',
  () => ({ CommunityModuleContext: CommunityModuleCtx }),
);

import { UpdateModuleButton } from './UpdateModuleButton/UpdateModuleButton';
import { UpdateAllModulesButton } from './UpdateAllModulesButton/UpdateAllModulesButton';

const DOWNLOAD_URL = '/modules/community-resource';
const TEMPLATES_URL =
  '/apis/operator.kyma-project.io/v1beta2/namespaces/kyma-system/moduletemplates';
const DEPLOYMENTS_URL = '/apis/apps/v1/namespaces/default/deployments';

const makeTpl = (
  module: string,
  version: string,
  { installed = false, name = `${module}-${version}` } = {},
): any => ({
  apiVersion: 'operator.kyma-project.io/v1beta2',
  kind: 'ModuleTemplate',
  metadata: {
    name,
    namespace: 'kyma-system',
    labels: { 'operator.kyma-project.io/module-name': module },
    ...(installed && { creationTimestamp: '2026-01-01T00:00:00Z' }),
  },
  spec: {
    version,
    resources: [{ name: 'rawManifest', link: `${module}-${version}.yaml` }],
  },
});

const postedTo = (url: string) =>
  postMock.mock.calls
    .filter(([calledUrl]) => calledUrl === url)
    .map(([, resource]) => resource.metadata.name);

const deletedUrls = () => deleteMock.mock.calls.map(([url]) => url);

const click = (element: HTMLElement) =>
  act(async () => {
    fireEvent.click(element);
  });

const confirmUpdate = () =>
  click(screen.getAllByText('kyma-modules.update').at(-1)!);

let finishDownload: () => void;

beforeEach(() => {
  vi.clearAllMocks();
  const download = new Promise<void>((resolve) => (finishDownload = resolve));
  deleteMock.mockResolvedValue({});
  postMock.mockImplementation(async (url: string, data: any) => {
    if (url !== DOWNLOAD_URL) return data;
    await download;
    return [
      {
        apiVersion: 'apps/v1',
        kind: 'Deployment',
        metadata: { name: data.link },
      },
    ];
  });
});

// flush deferred UI5 Dialog renders before teardown (twice: first reschedules, second flushes)
afterEach(async () => {
  await act(async () => {
    await renderFinished();
    await renderFinished();
  });
});

const expectUpdated = () =>
  waitFor(() =>
    expect(notifySuccessMock).toHaveBeenCalledWith({
      content: 'modules.community.messages.modules-updated',
    }),
  );

const expectFailed = () =>
  waitFor(() => expect(notifyErrorMock).toHaveBeenCalled(), { timeout: 3000 });

describe('Update button', () => {
  const oldTpl = makeTpl('busola', '1.0.0', { installed: true });
  const newTpl = makeTpl('busola', '2.0.0');

  const startUpdate = async (props = {}) => {
    const view = render(
      <UpdateModuleButton
        moduleName="busola"
        currentVersion="1.0.0"
        newVersion="2.0.0"
        moduleTpl={newTpl}
        oldModuleTemplates={[oldTpl]}
        {...props}
      />,
    );
    await click(screen.getByText('kyma-modules.update'));
    await confirmUpdate();
    return view;
  };

  it('finishes the update when it unmounts during the download', async () => {
    const { unmount } = await startUpdate();
    unmount();
    finishDownload();

    await expectUpdated();
    expect(postedTo(DEPLOYMENTS_URL)).toEqual(['busola-2.0.0.yaml']);
    expect(postedTo(TEMPLATES_URL)).toEqual(['busola-2.0.0']);
    expect(deletedUrls()).toEqual([`${TEMPLATES_URL}/busola-1.0.0`]);
  });

  it('deletes the old template only after the new one is applied', async () => {
    await startUpdate();
    expect(deleteMock).not.toHaveBeenCalled();
    finishDownload();

    await expectUpdated();
    expect(deleteMock.mock.invocationCallOrder[0]).toBeGreaterThan(
      postMock.mock.invocationCallOrder.at(-1)!,
    );
  });

  it('keeps the old template when the download fails', async () => {
    postMock.mockRejectedValue(new Error('Bad gateway'));
    await startUpdate();

    await expectFailed();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('keeps the old template when the new one cannot be applied', async () => {
    const respond = postMock.getMockImplementation()!;
    postMock.mockImplementation((url: string, data: any) =>
      url === TEMPLATES_URL
        ? Promise.reject(new Error('Forbidden'))
        : respond(url, data),
    );
    await startUpdate();
    finishDownload();

    await expectFailed();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('does not delete a template that the new version replaces in place', async () => {
    await startUpdate({
      moduleTpl: makeTpl('busola', '2.0.0', { name: 'busola' }),
      oldModuleTemplates: [
        makeTpl('busola', '1.0.0', { name: 'busola', installed: true }),
      ],
    });
    finishDownload();

    await expectUpdated();
    expect(deleteMock).not.toHaveBeenCalled();
  });
});

describe('Update All button', () => {
  const oldTemplates = ['mod-a', 'mod-b'].map((name) =>
    makeTpl(name, '1.0.0', { installed: true }),
  );
  const newTemplates = ['mod-a', 'mod-b'].map((name) => makeTpl(name, '2.0.0'));
  const installedModules = ['mod-a', 'mod-b'].map((name) => ({
    name,
    version: '1.0.0',
  }));

  const view = (modules: any[], installedTpls: any[], preloadedTpls: any[]) => (
    <ModuleTemplatesCtx.Provider
      value={{ preloadedCommunityTemplates: preloadedTpls }}
    >
      <CommunityModuleCtx.Provider
        value={{
          installedCommunityModules: modules,
          installedCommunityModuleTemplates: { items: installedTpls },
        }}
      >
        <UpdateAllModulesButton />
      </CommunityModuleCtx.Provider>
    </ModuleTemplatesCtx.Provider>
  );

  it('applies the new templates when the modules leave the list during the download', async () => {
    const { rerender } = render(
      view(installedModules, oldTemplates, newTemplates),
    );
    await click(screen.getByText('modules.community.update.update-all'));
    await confirmUpdate();
    await waitFor(() => expect(postMock).toHaveBeenCalled());
    rerender(view([], [], []));
    finishDownload();

    await expectUpdated();
    expect(postedTo(TEMPLATES_URL)).toEqual(['mod-a-2.0.0', 'mod-b-2.0.0']);
    expect(deletedUrls()).toEqual([
      `${TEMPLATES_URL}/mod-a-1.0.0`,
      `${TEMPLATES_URL}/mod-b-1.0.0`,
    ]);
  });

  it('leaves modules alone that were deselected in the dialog', async () => {
    render(view(installedModules, oldTemplates, newTemplates));
    await click(screen.getByText('modules.community.update.update-all'));

    const selection: any = document.querySelector('ui5-table-selection-multi');
    selection.getSelectedAsSet = () => new Set(['mod-a']);
    await act(async () => {
      fireEvent(selection, new CustomEvent('change'));
    });
    await confirmUpdate();
    finishDownload();

    await expectUpdated();
    expect(postedTo(TEMPLATES_URL)).toEqual(['mod-a-2.0.0']);
    expect(deletedUrls()).toEqual([`${TEMPLATES_URL}/mod-a-1.0.0`]);
  });
});
