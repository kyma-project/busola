import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Form, Input } from '@ui5/webcomponents-react';
import { readTerminalUserConfig } from 'components/App/BusolaTerminal/terminalUserConfig';
import { DEFAULT_ENTRYPOINT } from 'components/App/BusolaTerminal/useLaunchTerminal';
import { FormField } from 'shared/ResourceForm/components/FormField';

export function TerminalPodExecSettings() {
  const { t } = useTranslation();
  const stored = readTerminalUserConfig();
  const [entrypoint, setEntrypoint] = useState(
    stored.entrypoint ?? DEFAULT_ENTRYPOINT,
  );

  return (
    <Form labelSpan="S12 M4 L4 XL4" layout="S1 M1 L1 XL1">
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
