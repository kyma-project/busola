import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Form, Input, Option, Select } from '@ui5/webcomponents-react';
import {
  readTerminalUserConfig,
  writeTerminalUserConfig,
} from 'components/App/BusolaTerminal/terminalUserConfig';
import { FormField } from 'shared/ResourceForm/components/FormField';
import { HintButton } from 'shared/components/HintButton/HintButton';

const DEFAULT_ENTRYPOINT = '/bin/bash';
const DEFAULT_INACTIVITY_TIMEOUT = 5;
const TIME_UNITS = ['minute', 'hour', 'day', 'month', 'year'];

export function TerminalGeneralSettings({
  defaultImage,
  onChange,
}: {
  defaultImage: string;
  onChange: (image: string, entrypoint: string) => void;
}) {
  const { t } = useTranslation();
  const stored = readTerminalUserConfig();
  const [image, setImage] = useState(stored.image ?? defaultImage);
  const [entrypoint, setEntrypoint] = useState(
    stored.entrypoint ?? DEFAULT_ENTRYPOINT,
  );
  const [inactivityTimeout, setInactivityTimeout] = useState(
    DEFAULT_INACTIVITY_TIMEOUT,
  );
  const [showTitleDescription, setShowTitleDescription] = useState(false);

  useEffect(() => {
    writeTerminalUserConfig({ image, entrypoint });
    onChange(image, entrypoint);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [image, entrypoint]);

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
              className="input-with-hint"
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
      <FormField
        label={t('settings.terminal.inactivity-timeout')}
        input={(props) => (
          <>
            <Input
              {...props}
              type="Number"
              value={inactivityTimeout}
              onInput={(e: Event) => {
                setInactivityTimeout(
                  Number((e.target as HTMLInputElement).value),
                );
              }}
              accessibleName={t('settings.terminal.inactivity-timeout')}
              className="input-pair-element"
            />
            <Select
              {...props}
              className="input-pair-element"
              onChange={onChange}
            >
              {TIME_UNITS.map((time_unit) => (
                <Option value={time_unit} key={time_unit}>
                  {time_unit}
                </Option>
              ))}
            </Select>
          </>
        )}
      />
    </Form>
  );
}
