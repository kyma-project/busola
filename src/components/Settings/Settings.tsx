import {
  Button,
  Icon,
  Dialog,
  Bar,
  Form,
  ListDomRef,
} from '@ui5/webcomponents-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAtom, useAtomValue } from 'jotai';
import {
  clearTerminalUserConfig,
  readTerminalUserConfig,
  writeTerminalUserConfig,
} from 'components/App/BusolaTerminal/terminalUserConfig';
import { useEventListener } from 'hooks/useEventListener';
import { TabContainer, Tab } from '@ui5/webcomponents-react';

import { VerticalTabs } from 'shared/components/VerticalTabs/VerticalTabs';
import { isSettingsOpenAtom } from 'state/settings/isSettingsModalOpenAtom';
import { showTerminalAtom } from 'state/showTerminalAtom';
import { terminalSessionAtom } from 'state/terminalSessionAtom';

import ConfirmationSettings from './ConfirmationSettings';
import LanguageSettings from './LanguageSettings';
import NamespaceSettings from './NamespaceSettings';
import ResourceValidationSettings from './ResourceValidation/ResourceValidationSettings';
import OtherSettings from './OtherSettings';
import ProtectedSettings from './ProtectedSettings';
import ThemeChooser from './ThemeChooser';
import EditViewSettings from './EditViewSettings';
import BannerSettings from './BannerSettings';
import { TerminalGeneralSettings } from './TerminalGeneralSettings';
import {
  DEFAULT_ENTRYPOINT,
  DEFAULT_IMAGE,
  useProvisionTerminal,
} from 'components/App/BusolaTerminal/useLaunchTerminal';
import { configFeaturesNames, TerminalFeature } from 'state/types';
import { useFeature } from 'hooks/useFeature';
import './Settings.scss';

export function Settings() {
  const { t } = useTranslation();
  const { config, isEnabled: isTerminalEnabled } = useFeature<TerminalFeature>(
    configFeaturesNames.TERMINAL,
  );
  const provision = useProvisionTerminal();
  const showTerminal = useAtomValue(showTerminalAtom);
  const sessionInfo = useAtomValue(terminalSessionAtom);
  const stored = readTerminalUserConfig();
  const defaultImage = config?.image ?? DEFAULT_IMAGE;
  const [isModalOpen, setModalOpen] = useAtom(isSettingsOpenAtom);
  const listRef = useRef<ListDomRef>(null);
  const [tabId, setTabId] = useState(1);
  const [image, setImage] = useState(stored.image ?? defaultImage);
  const [entrypoint, setEntrypoint] = useState(
    stored.entrypoint ?? DEFAULT_ENTRYPOINT,
  );

  const tabs = [
    {
      title: t('settings.appearance.title'),
      icon: (
        <Icon
          style={{ margin: 'auto' }}
          name="palette"
          accessibleName={t('settings.appearance.title')}
          className="bsl-icon-xl"
        />
      ),
      id: 1,
      onActivate: () => {
        setTimeout(() => {
          (listRef?.current?.children[0] as HTMLElement)?.focus();
        }, 0);
      },
    },
    {
      title: t('settings.language.title'),
      icon: (
        <Icon
          style={{ margin: 'auto' }}
          name="globe"
          accessibleName={t('settings.language.title')}
          className="bsl-icon-xl"
        />
      ),
      id: 2,
    },
    ...(isTerminalEnabled
      ? [
          {
            title: t('settings.terminal.title'),
            icon: (
              <Icon
                style={{ margin: 'auto' }}
                name="command-line-interfaces"
                accessibleName={t('settings.terminal.title')}
                className="bsl-icon-xl"
              />
            ),
            id: 4,
          },
        ]
      : []),
    {
      title: t('settings.general.title'),
      description: t('settings.general.description'),
      icon: (
        <Icon
          style={{ margin: 'auto' }}
          name="database"
          accessibleName={t('settings.general.title')}
          className="bsl-icon-xl"
        />
      ),
      id: 3,
    },
  ];

  const handleCloseModal = () => {
    setModalOpen(false);
  };

  const handleCloseWithEscape = (e: Event) => {
    if ((e as KeyboardEvent).key === 'Escape') handleCloseModal();
  };

  const handleSaveTerminalSettings = () => {
    const resolvedImage = image.trim() ? image : defaultImage;
    writeTerminalUserConfig({
      image: resolvedImage,
      entrypoint,
    });
    // Replace the running pod on save so a config change does not orphan the
    // old pod; skip provisioning entirely when the terminal is not open.
    if (showTerminal.isOpen) {
      sessionInfo.abortController?.abort();
      sessionInfo.deprovisionPod();
      provision(resolvedImage, entrypoint);
    }
    handleCloseModal();
  };

  const restoreDefaults = () => {
    setImage(defaultImage);
    setEntrypoint(DEFAULT_ENTRYPOINT);
    clearTerminalUserConfig();
  };

  useEventListener('keydown', handleCloseWithEscape);

  return (
    <Dialog
      onClose={handleCloseModal}
      open={isModalOpen}
      headerText={t('navigation.settings.title')}
      footer={
        <Bar
          design="Footer"
          endContent={
            <>
              {tabId === 4 && (
                <Button
                  design="Emphasized"
                  onClick={handleSaveTerminalSettings}
                >
                  {t('common.buttons.save')}
                </Button>
              )}
              <Button design="Transparent" onClick={handleCloseModal}>
                {t('common.buttons.close')}
              </Button>
            </>
          }
        />
      }
      className="settings-dialog"
    >
      <VerticalTabs tabs={tabs} tabId={tabId} onSetTabId={setTabId}>
        <VerticalTabs.Content id={1}>
          <TabContainer
            tabLayout="Inline"
            contentBackgroundDesign="Transparent"
          >
            <Tab
              style={{ padding: '-16px -32px' }}
              key="theme-settings"
              text={t('settings.theme')}
            >
              <ThemeChooser listRef={listRef} />
            </Tab>
          </TabContainer>
        </VerticalTabs.Content>
        <VerticalTabs.Content id={2}>
          <TabContainer
            tabLayout="Inline"
            contentBackgroundDesign="Transparent"
          >
            <Tab key="language-settings" text={t('settings.language.title')}>
              <Form labelSpan="S12 M4 L4 XL4" layout="S1 M1 L1 XL1">
                <LanguageSettings />
              </Form>
            </Tab>
          </TabContainer>
        </VerticalTabs.Content>
        <VerticalTabs.Content id={4}>
          <TabContainer
            tabLayout="Inline"
            contentBackgroundDesign="Transparent"
          >
            <Tab key="terminal-general" text={t('settings.terminal.general')}>
              <TerminalGeneralSettings
                image={image}
                entrypoint={entrypoint}
                setImage={setImage}
                setEntrypoint={setEntrypoint}
                restoreDefaults={restoreDefaults}
              />
            </Tab>
          </TabContainer>
        </VerticalTabs.Content>
        <VerticalTabs.Content id={3}>
          <TabContainer
            tabLayout="Inline"
            contentBackgroundDesign="Transparent"
          >
            <Tab
              key="cluster-interaction"
              text={t('settings.general.interaction.title')}
            >
              <Form labelSpan="S12 M4 L4 XL4" layout="S1 M1 L1 XL1">
                <NamespaceSettings />
                <ConfirmationSettings />
                <ProtectedSettings />
                <EditViewSettings />
              </Form>
            </Tab>
            <Tab
              key="resource-validation"
              text={t('settings.general.resourcesValidation.title')}
            >
              <ResourceValidationSettings />
            </Tab>
            <Tab key="other-settings" text={t('settings.other.title')}>
              <Form labelSpan="S12 M4 L4 XL4" layout="S1 M1 L1 XL1">
                <OtherSettings />
                <BannerSettings />
              </Form>
            </Tab>
          </TabContainer>
        </VerticalTabs.Content>
      </VerticalTabs>
    </Dialog>
  );
}
