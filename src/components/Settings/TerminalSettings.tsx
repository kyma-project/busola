import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Form, Input } from '@ui5/webcomponents-react';
import {
  readTerminalUserConfig,
  writeTerminalUserConfig,
} from 'components/App/BusolaTerminal/terminalUserConfig';
import './TerminalSettings.scss';
import { FormField } from 'shared/ResourceForm/components/FormField';

const DEFAULT_ENTRYPOINT = '/bin/bash';

export function TerminalSettings({
  defaultImage,
  onStart,
}: {
  defaultImage: string;
  onStart: (image: string, entrypoint: string) => void;
}) {
  const { t } = useTranslation();
  const stored = readTerminalUserConfig();
  const [image, setImage] = useState(stored.image ?? defaultImage);
  const [entrypoint, setEntrypoint] = useState(
    stored.entrypoint ?? DEFAULT_ENTRYPOINT,
  );

  const handleChange = () => {
    writeTerminalUserConfig({ image, entrypoint });
    onStart(image, entrypoint);
  };

  return (
    <Form labelSpan="S12 M4 L4 XL4" layout="S1 M1 L1 XL1">
      <FormField
        label={t('settings.terminal.image-label')}
        input={(props) => (
          <Input
            {...props}
            type="Text"
            id="terminal-image"
            value={image}
            onInput={(e: Event) => {
              setImage((e.target as HTMLInputElement).value);
            }}
            accessibleName={t('settings.terminal.image-label')}
            className="full-width"
          />
        )}
      />
      <FormField
        label={t('settings.terminal.command-label')}
        input={(props) => (
          <Input
            {...props}
            type="Text"
            id="terminal-entrypoint"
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
