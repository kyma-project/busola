import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Form, Input } from '@ui5/webcomponents-react';
import { readTerminalUserConfig } from 'components/App/BusolaTerminal/terminalUserConfig';
import { HintButton } from 'shared/components/HintButton/HintButton';
import { FormField } from 'shared/ResourceForm/components/FormField';
import { DEFAULT_ENTRYPOINT } from 'components/App/BusolaTerminal/useLaunchTerminal';

export function TerminalPodAttachSettings({
  defaultImage,
}: {
  defaultImage: string;
}) {
  const { t } = useTranslation();
  const stored = readTerminalUserConfig();
  const [image, setImage] = useState(stored.image ?? defaultImage);
  const [entrypoint, setEntrypoint] = useState(
    stored.entrypoint ?? DEFAULT_ENTRYPOINT,
  );
  const [showTitleDescription, setShowTitleDescription] = useState(false);

  return (
    <Form labelSpan="S12 M4 L4 XL4" layout="S1 M1 L1 XL1">
      <FormField
        label={t('settings.terminal.image-label')}
        input={(props) => (
          <>
            <Input
              {...props}
              type="Text"
              value={image}
              onInput={(e: Event) => {
                setImage((e.target as HTMLInputElement).value);
              }}
              accessibleName={t('settings.terminal.image-label')}
              className="full-width"
            />
            <HintButton
              className="sap-margin-begin-tiny"
              setShowTitleDescription={setShowTitleDescription}
              showTitleDescription={showTitleDescription}
              description={t('settings.terminal.image-description-warning')}
            />
          </>
        )}
      />
      <FormField
        label={t('settings.terminal.command-label')}
        input={(props) => (
          <Input
            {...props}
            type="Text"
            value={entrypoint}
            onInput={(e: Event) => {
              setEntrypoint((e.target as HTMLInputElement).value);
            }}
            accessibleName={t('settings.terminal.command-label')}
            className="full-width"
          />
        )}
      />
    </Form>
  );
}
