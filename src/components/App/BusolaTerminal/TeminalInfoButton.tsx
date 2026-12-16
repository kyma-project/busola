import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Label } from '@ui5/webcomponents-react';
import { HintButton } from 'shared/components/HintButton/HintButton';

export function TerminalInfoButton() {
  const { t } = useTranslation();
  const [showTitleDescription, setShowTitleDescription] = useState(false);

  return (
    <HintButton
      className="sap-margin-begin-tiny"
      setShowTitleDescription={setShowTitleDescription}
      description={
        // TODO: Replace hardcoded values with real ones.
        <>
          <Label>{t('settings.terminal.image-label')}:</Label>
          <div>
            http://europe-docker.pkg.dev/kyma-project/prod/busola-dev-toolbox:latest
          </div>
          <Label>{t('settings.terminal.command-label')}:</Label>
          <div>/bin/sh</div>
          <Label>{t('settings.terminal.inactivity-timeout')}:</Label>
          <div>5 minutes</div>
        </>
      }
      showTitleDescription={showTitleDescription}
    />
  );
}
