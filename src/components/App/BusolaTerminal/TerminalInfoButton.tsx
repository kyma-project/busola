import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Label } from '@ui5/webcomponents-react';
import { HintButton } from 'shared/components/HintButton/HintButton';
import {
  DEFAULT_IMAGE,
  DEFAULT_ENTRYPOINT,
} from 'components/App/BusolaTerminal/useLaunchTerminal';
import { readTerminalUserConfig } from './terminalUserConfig';

export function TerminalInfoButton() {
  const { t } = useTranslation();
  const stored = readTerminalUserConfig();
  const [showTitleDescription, setShowTitleDescription] = useState(false);

  return (
    <HintButton
      className="sap-margin-begin-tiny"
      setShowTitleDescription={setShowTitleDescription}
      description={
        <>
          <Label>{t('settings.terminal.image-label')}:</Label>
          <div>{stored.image ?? DEFAULT_IMAGE}</div>
          <Label>{t('settings.terminal.command-label')}:</Label>
          <div>{stored.entrypoint ?? DEFAULT_ENTRYPOINT}</div>
        </>
      }
      showTitleDescription={showTitleDescription}
    />
  );
}
