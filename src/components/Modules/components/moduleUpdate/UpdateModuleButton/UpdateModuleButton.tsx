import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import {
  Button,
  FormItem,
  Label,
  MessageBox,
  Text,
} from '@ui5/webcomponents-react';
import { ModuleTemplateType } from 'components/Modules/support';
import { ResourceDetailsForm } from 'shared/components/ResourceDetails/ResourceDetailsForm';
import { useNotification } from 'shared/contexts/NotificationContext';
//import { ExternalLink } from 'shared/components/ExternalLink/ExternalLink';
import './UpdateModuleButton.scss';
import {
  useDeleteOldModuleTemplates,
  DeleteOldModulesCheck,
} from '../DeleteOldModulesCheck/DeleteOldModulesCheck';
import { useUpdateCommunityModules } from '../useUpdateCommunityModules';

type UpdateModuleButtonProps = {
  moduleName: string;
  currentVersion: string;
  newVersion: string;
  moduleTpl: ModuleTemplateType;
  oldModuleTemplates?: ModuleTemplateType[];
};

export const UpdateModuleButton = ({
  moduleName,
  currentVersion,
  newVersion,
  moduleTpl,
  oldModuleTemplates = [],
}: UpdateModuleButtonProps) => {
  const { t } = useTranslation();
  const notification = useNotification();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const updateCommunityModules = useUpdateCommunityModules();
  const { deleteOldTemplates, setDeleteOldTemplate, deleteOldTemplate } =
    useDeleteOldModuleTemplates(oldModuleTemplates);

  const handleUpdate = async () => {
    setIsDialogOpen(false);

    notification.notifySuccess({
      content: t('modules.community.messages.module-update-started'),
    });

    try {
      await updateCommunityModules([moduleTpl]);
      await deleteOldTemplates([moduleTpl]);

      notification.notifySuccess({
        content: t('modules.community.messages.modules-updated'),
      });
    } catch (e) {
      notification.notifyError({
        content: t('modules.community.messages.install-failure', {
          resourceType: moduleName,
          error: e instanceof Error ? e.message : '',
        }),
      });
    }
  };

  return (
    <>
      <Button
        onClick={(e) => {
          e.stopPropagation();
          setDeleteOldTemplate(true);
          setIsDialogOpen(true);
        }}
        data-testid="update-module-btn"
      >
        {t('kyma-modules.update')}
      </Button>
      {isDialogOpen && (
        <MessageBox
          className="update-module-dialog"
          open={isDialogOpen}
          onClose={() => setIsDialogOpen(false)}
          titleText={t('modules.community.update.title')}
          actions={[
            <Button key="update" design="Emphasized" onClick={handleUpdate}>
              {t('kyma-modules.update')}
            </Button>,
            <Button key="cancel" onClick={() => setIsDialogOpen(false)}>
              {t('common.buttons.cancel')}
            </Button>,
          ]}
        >
          <Text>
            <Trans
              i18nKey="modules.community.update.confirmation"
              values={{ moduleName }}
            >
              <span style={{ fontWeight: 'bold' }}></span>
            </Trans>
          </Text>
          <ResourceDetailsForm layout="S1 M1 L1 XL1" className="no-padding">
            <FormItem
              labelContent={
                <Label showColon>
                  {t('modules.community.update.current-version')}
                </Label>
              }
            >
              <Text>{currentVersion}</Text>
            </FormItem>
            <FormItem
              labelContent={
                <Label showColon>
                  {t('modules.community.update.latest-version')}
                </Label>
              }
            >
              <Text>{newVersion}</Text>
            </FormItem>
          </ResourceDetailsForm>
          {/*TODO: Has to be adjusted when we get Release Notes in modules -
            https://github.com/kyma-project/busola/issues/4826*/}
          {/* {moduleTpl?.spec?.info?.releaseNotes && (
              <ExternalLink
                linkClassName="release-notes-link"
                url={moduleTpl.spec.info.releaseNotes}
                text="Release Notes"
              />
            )} */}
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
