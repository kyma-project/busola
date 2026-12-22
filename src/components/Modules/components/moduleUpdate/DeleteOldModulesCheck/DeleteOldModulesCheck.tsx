import { useState } from 'react';
import { CheckBox } from '@ui5/webcomponents-react';
import {
  DEFAULT_K8S_NAMESPACE,
  ModuleTemplateType,
  getResourcePath,
} from 'components/Modules/support';
import { useTranslation } from 'react-i18next';
import { useDelete } from 'shared/hooks/BackendAPI/useMutation';
import { useNotification } from 'shared/contexts/NotificationContext';

const isSameTemplate = (a: ModuleTemplateType, b: ModuleTemplateType) =>
  a.metadata.name === b.metadata.name &&
  (a.metadata.namespace || DEFAULT_K8S_NAMESPACE) ===
    (b.metadata.namespace || DEFAULT_K8S_NAMESPACE);

export const useDeleteOldModuleTemplates = (
  oldModuleTemplates: ModuleTemplateType[],
) => {
  const { t } = useTranslation();
  const deleteRequest = useDelete();
  const notification = useNotification();
  const [deleteOldTemplate, setDeleteOldTemplate] = useState(true);

  const deleteOldTemplates = async (newTemplates: ModuleTemplateType[]) => {
    if (!deleteOldTemplate) return;

    // a new version can reuse the old template's name and replace it in place
    const templatesToDelete = oldModuleTemplates.filter(
      (oldTpl) =>
        !newTemplates.some((newTpl) => isSameTemplate(oldTpl, newTpl)),
    );

    await Promise.all(
      templatesToDelete.map(async (tpl) => {
        const url = getResourcePath(tpl);
        try {
          await deleteRequest(url);
        } catch (e) {
          notification.notifyError({
            content: t('modules.community.messages.delete-template-failure', {
              error: e instanceof Error ? e.message : '',
            }),
          });
        }
      }),
    );
  };

  return { deleteOldTemplate, setDeleteOldTemplate, deleteOldTemplates };
};

export const DeleteOldModulesCheck = ({
  oldModuleTemplates,
  setDeleteOldTemplate,
  deleteOldTemplate,
}: {
  oldModuleTemplates: ModuleTemplateType[];
  setDeleteOldTemplate: (value: boolean) => void;
  deleteOldTemplate: boolean;
}) => {
  const { t } = useTranslation();

  return (
    <>
      {oldModuleTemplates.length > 0 && (
        <CheckBox
          data-testid="delete-old-template"
          checked={deleteOldTemplate}
          onChange={(e) => setDeleteOldTemplate(e.target.checked)}
          text={t('modules.community.update.delete-old-templates')}
          accessibleName={t('modules.community.update.delete-old-templates')}
        />
      )}
    </>
  );
};
