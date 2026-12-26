import { useState, useContext, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  MessageBox,
  Table,
  TableCell,
  TableHeaderCell,
  TableHeaderRow,
  TableRow,
  TableSelectionMulti,
  TableSelectionMultiDomRef,
  Text,
} from '@ui5/webcomponents-react';
import { getModuleName, ModuleTemplateType } from 'components/Modules/support';
import { getUpdateTemplate } from '../../../community/communityModulesHelpers';
import { useNotification } from 'shared/contexts/NotificationContext';
import { ModuleTemplatesContext } from 'components/Modules/providers/ModuleTemplatesProvider';
import { CommunityModuleContext } from 'components/Modules/community/providers/CommunityModuleProvider';
import {
  useDeleteOldModuleTemplates,
  DeleteOldModulesCheck,
} from '../DeleteOldModulesCheck/DeleteOldModulesCheck';
import { useUpdateCommunityModules } from '../useUpdateCommunityModules';

type UpdatableModule = {
  moduleName: string;
  currentVersion: string;
  newVersion: string;
  moduleTpl: ModuleTemplateType;
};

export const UpdateAllModulesButton = () => {
  const { t } = useTranslation();
  const notification = useNotification();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedModuleNames, setSelectedModuleNames] = useState<Set<string>>(
    new Set(),
  );
  const updateCommunityModules = useUpdateCommunityModules();

  const selectionRef = useRef<TableSelectionMultiDomRef | null>(null);

  const { preloadedCommunityTemplates } = useContext(ModuleTemplatesContext);
  const { installedCommunityModules, installedCommunityModuleTemplates } =
    useContext(CommunityModuleContext);

  const updatableModules: UpdatableModule[] = installedCommunityModules
    .map((installedModule) => {
      const repoTpl = getUpdateTemplate(
        installedModule.name,
        preloadedCommunityTemplates,
        installedCommunityModules,
      );
      if (!repoTpl) return null;
      return {
        moduleName: installedModule.name,
        currentVersion: installedModule.version,
        newVersion: repoTpl.spec.version,
        moduleTpl: repoTpl,
      };
    })
    .filter((m): m is UpdatableModule => m !== null);

  const selectedModules = updatableModules.filter((m) =>
    selectedModuleNames.has(m.moduleName),
  );

  const oldModuleTemplates = selectedModules.flatMap(
    ({ moduleName, newVersion }) =>
      (installedCommunityModuleTemplates.items ?? []).filter(
        (tpl) =>
          tpl.metadata.creationTimestamp !== undefined &&
          getModuleName(tpl) === moduleName &&
          tpl.spec.version !== newVersion,
      ),
  );

  const { deleteOldTemplates, setDeleteOldTemplate, deleteOldTemplate } =
    useDeleteOldModuleTemplates(oldModuleTemplates);

  if (updatableModules.length === 0) return null;

  const handleSelectionChange = () => {
    const selectionFeature = selectionRef.current;
    if (!selectionFeature) return;

    const newSelectedSet = selectionFeature.getSelectedAsSet();
    setSelectedModuleNames(new Set(newSelectedSet));
  };

  const handleOpen = () => {
    setSelectedModuleNames(new Set(updatableModules.map((m) => m.moduleName)));
    setDeleteOldTemplate(true);
    setIsDialogOpen(true);
  };

  const handleUpdate = async () => {
    setIsDialogOpen(false);

    notification.notifySuccess({
      content: t('modules.community.messages.module-update-started'),
    });

    // Wait for the browser to paint the toast before starting async work.
    await new Promise((resolve) => requestAnimationFrame(resolve));

    const newTemplates = selectedModules.map((m) => m.moduleTpl);

    try {
      await updateCommunityModules(newTemplates);
      await deleteOldTemplates(newTemplates);

      notification.notifySuccess({
        content: t('modules.community.messages.modules-updated'),
      });
    } catch (e) {
      notification.notifyError({
        content: t('modules.community.messages.install-failure', {
          resourceType: selectedModules.map((m) => m.moduleName).join(', '),
          error: e instanceof Error ? e.message : '',
        }),
      });
    }
  };

  return (
    <>
      <Button onClick={handleOpen}>
        {t('modules.community.update.update-all')}
      </Button>
      {isDialogOpen && (
        <MessageBox
          className="update-all-modules-dialog"
          open={isDialogOpen}
          onClose={() => setIsDialogOpen(false)}
          titleText={t('modules.community.update.update-all-title')}
          actions={[
            <Button
              key="update"
              design="Emphasized"
              onClick={handleUpdate}
              disabled={selectedModuleNames.size === 0}
            >
              {t('kyma-modules.update')}
            </Button>,
            <Button key="cancel" onClick={() => setIsDialogOpen(false)}>
              {t('common.buttons.cancel')}
            </Button>,
          ]}
        >
          <Text className="sap-margin-small">
            {t('modules.community.update.update-all-confirmation')}
          </Text>
          <Table
            features={
              <TableSelectionMulti
                ref={selectionRef}
                selected={[...selectedModuleNames].join(' ')}
                onChange={handleSelectionChange}
              />
            }
            headerRow={
              <TableHeaderRow>
                <TableHeaderCell>
                  {t('modules.community.update.module')}
                </TableHeaderCell>
                <TableHeaderCell>
                  {t('modules.community.update.current-version')}
                </TableHeaderCell>
                <TableHeaderCell>
                  {t('modules.community.update.latest-version')}
                </TableHeaderCell>
                <TableHeaderCell>
                  {t('modules.community.update.note')}
                </TableHeaderCell>
              </TableHeaderRow>
            }
          >
            {updatableModules.length !== 0 &&
              updatableModules.map(
                ({ moduleName, currentVersion, newVersion }) => (
                  <TableRow key={moduleName} rowKey={moduleName}>
                    <TableCell>{moduleName}</TableCell>
                    <TableCell>{currentVersion}</TableCell>
                    <TableCell>{newVersion}</TableCell>
                    <TableCell>
                      {/* TODO: Has to be adjusted when we get Release Notes in modules - 
                        https://github.com/kyma-project/busola/issues/4826 */}
                    </TableCell>
                  </TableRow>
                ),
              )}
          </Table>
          <DeleteOldModulesCheck
            oldModuleTemplates={oldModuleTemplates}
            deleteOldTemplate={deleteOldTemplate}
            setDeleteOldTemplate={setDeleteOldTemplate}
          />
        </MessageBox>
      )}
    </>
  );
};
