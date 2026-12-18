import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Form, Input, Option, Select } from '@ui5/webcomponents-react';
import { FormField } from 'shared/ResourceForm/components/FormField';
import { HintButton } from 'shared/components/HintButton/HintButton';
import './TerminalGeneralSettings.scss';

const TIME_UNITS = ['minute', 'hour', 'day', 'month', 'year'];

export function TerminalGeneralSettings({
  image,
  entrypoint,
  inactivityTimeout,
  inactivityTimeoutUnit,
  setImage,
  setEntrypoint,
  setInactivityTimeout,
  setInactivityTimeoutUnit,
  restoreDefaults,
}: {
  image: string;
  entrypoint: string;
  inactivityTimeout: string;
  inactivityTimeoutUnit: string;
  setImage: (image: string) => void;
  setEntrypoint: (entrypoint: string) => void;
  setInactivityTimeout: (inactivityTimeout: string) => void;
  setInactivityTimeoutUnit: (inactivityTimeoutUnit: string) => void;
  restoreDefaults: () => void;
}) {
  const { t } = useTranslation();
  const [showImageDescription, setShowImageDescription] = useState(false);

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
              setShowTitleDescription={setShowImageDescription}
              showTitleDescription={showImageDescription}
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
                setInactivityTimeout((e.target as HTMLInputElement).value);
              }}
              accessibleName={t('settings.terminal.inactivity-timeout')}
              className="input-pair-element"
            />
            <Select
              {...props}
              className="input-pair-element"
              onChange={(e) =>
                setInactivityTimeoutUnit(e.detail.selectedOption.value ?? '')
              }
            >
              {TIME_UNITS.map((time_unit) => (
                <Option
                  value={time_unit}
                  key={time_unit}
                  selected={time_unit === inactivityTimeoutUnit}
                >
                  {t(`settings.terminal.units.${time_unit}`)}
                </Option>
              ))}
            </Select>
          </>
        )}
      />
      <div className="restore-btn-container">
        <Button design="Transparent" onClick={restoreDefaults}>
          {t('settings.buttons.restore')}
        </Button>
      </div>
    </Form>
  );
}
