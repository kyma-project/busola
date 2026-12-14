import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createPortal } from 'react-dom';
import {
  Bar,
  Button,
  Dialog,
  FlexBox,
  FlexBoxDirection,
  Input,
  Label,
  Text,
} from '@ui5/webcomponents-react';
import {
  readTerminalUserConfig,
  writeTerminalUserConfig,
} from './terminalUserConfig';
import './TerminalSettingsDialog.scss';

const DEFAULT_ENTRYPOINT = '/bin/bash';

export function TerminalSettingsDialog({
  defaultImage,
  onStart,
  onClose,
}: {
  defaultImage: string;
  onStart: (image: string, entrypoint: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const stored = readTerminalUserConfig();
  const [image, setImage] = useState(stored.image ?? defaultImage);
  const [entrypoint, setEntrypoint] = useState(
    stored.entrypoint ?? DEFAULT_ENTRYPOINT,
  );

  const handleStart = () => {
    writeTerminalUserConfig({ image, entrypoint });
    onStart(image, entrypoint);
    onClose();
  };

  return createPortal(
    <Dialog
      open
      className="terminal-settings-dialog"
      headerText={t('terminal.config.title')}
      accessibleName={t('terminal.config.title')}
      onClose={onClose}
      footer={
        <Bar
          design="Footer"
          slot="footer"
          endContent={
            <>
              <Button design="Emphasized" onClick={handleStart}>
                {t('terminal.config.start')}
              </Button>
              <Button design="Transparent" onClick={onClose}>
                {t('common.buttons.cancel')}
              </Button>
            </>
          }
        />
      }
    >
      <div className="terminal-settings-dialog__content">
        <FlexBox direction={FlexBoxDirection.Column} gap={'0.5rem'}>
          <Label for="terminal-image">{t('terminal.config.image-label')}</Label>
          <Input
            type="Text"
            id="terminal-image"
            value={image}
            onInput={(e: Event) => {
              setImage((e.target as HTMLInputElement).value);
            }}
            accessibleName={t('terminal.config.image-label')}
            className="full-width"
          />
          <Text className="terminal-settings-dialog__example">
            e.g. europe-docker.pkg.dev/my-project/my-repo/my-image:latest
          </Text>
        </FlexBox>
        <FlexBox direction={FlexBoxDirection.Column} gap={'0.5rem'}>
          <Label for="terminal-entrypoint">
            {t('terminal.config.entrypoint-label')}
          </Label>
          <Input
            type="Text"
            id="terminal-entrypoint"
            value={entrypoint}
            onInput={(e: Event) => {
              setEntrypoint((e.target as HTMLInputElement).value);
            }}
            accessibleName={t('terminal.config.entrypoint-label')}
            className="full-width"
          />
          <Text className="terminal-settings-dialog__example">
            e.g. /bin/sh
          </Text>
        </FlexBox>
      </div>
    </Dialog>,
    document.body,
  );
}
