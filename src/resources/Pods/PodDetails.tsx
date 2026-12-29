import { useTranslation } from 'react-i18next';
import pluralize from 'pluralize';
import { getLastTransitionTime } from 'resources/helpers';

import { ControlledBy } from 'shared/components/ControlledBy/ControlledBy';
import { ResourceDetails } from 'shared/components/ResourceDetails/ResourceDetails';
import { GenericList } from 'shared/components/GenericList/GenericList';
import { EventsList } from 'shared/components/EventsList';

import { filterByResource } from 'hooks/useMessageList';

import { PodStatus } from './PodStatus';
import ContainersData from './ContainersData';
import PodCreate from './PodCreate';
import { useUrl } from 'hooks/useUrl';
import { PodType, ResourceDescription } from 'resources/Pods';
import { Link } from 'shared/components/Link/Link';
import { EMPTY_TEXT_PLACEHOLDER } from 'shared/constants';
import { ReactNode, useState } from 'react';
import { Button } from '@ui5/webcomponents-react';
import { PodExecDialog } from 'resources/Pods/PodExecDialog';
import { useSetAtom } from 'jotai';
import { showTerminalAtom } from 'state/showTerminalAtom';
import { useFeature } from 'hooks/useFeature';
import { configFeaturesNames } from 'state/types';
import { useAttachDebugContainer } from 'components/App/BusolaTerminal/useAttachDebugContainer';

type PodDetailsProps = {
  resourceName: string;
  resourceType: string;
  namespace: string;
  [key: string]: any;
};

type VolumeType = {
  [key: string]: {
    name?: string;
    secretName?: string;
    claimName?: string;
  };
};

export function PodDetails({
  resourceName,
  namespace,
  ...props
}: PodDetailsProps) {
  const { t } = useTranslation();
  const { namespaceUrl } = useUrl();
  const [execDialogOpen, setExecDialogOpen] = useState(false);
  const setShowTerminalState = useSetAtom(showTerminalAtom);
  const { isEnabled: isTerminalEnabled } = useFeature(
    configFeaturesNames.TERMINAL,
  );
  const attachDebugContainer = useAttachDebugContainer();

  const Events = () => (
    <EventsList
      key="events"
      namespace={namespace}
      filter={filterByResource('Pod', resourceName)}
      hideInvolvedObjects={true}
    />
  );

  const customColumns = [
    {
      header: t('common.headers.owner'),
      value: (pod: PodType) => (
        <ControlledBy
          ownerReferences={pod.metadata.ownerReferences}
          namespace={pod.metadata.namespace}
        />
      ),
    },
  ];

  const customStatusColumns = [
    {
      header: t('common.labels.last-transition'),
      value: (pod: PodType) => getLastTransitionTime(pod?.status?.conditions),
    },
    {
      header: t('pods.status.host-ip'),
      value: (pod: PodType) => pod.status?.hostIP ?? EMPTY_TEXT_PLACEHOLDER,
    },
    {
      header: t('pods.status.pod-ip'),
      value: (pod: PodType) => pod.status?.podIP ?? EMPTY_TEXT_PLACEHOLDER,
    },
    {
      header: t('pods.status.pod-ips'),
      value: (pod: PodType) =>
        pod.status?.podIPs?.map((ip: any) => ip.ip).join(', ') ??
        EMPTY_TEXT_PLACEHOLDER,
    },
    {
      header: t('pods.status.nominated-node-name'),
      value: (pod: PodType) =>
        pod.status?.nominatedNodeName ?? EMPTY_TEXT_PLACEHOLDER,
    },
    {
      header: t('pods.status.qos-class'),
      value: (pod: PodType) => pod.status?.qosClass ?? EMPTY_TEXT_PLACEHOLDER,
    },
  ];

  const statusConditions = (pod: PodType) => {
    return pod?.status?.conditions?.map((condition: Record<string, any>) => {
      return {
        header: { titleText: condition.type, status: condition.status },
        message:
          condition.message ?? condition.reason ?? EMPTY_TEXT_PLACEHOLDER,
      };
    });
  };

  const VolumesList = (resource: Record<string, any>) => {
    const headerRenderer = () => [
      t('pods.headers.volume-name'),
      t('pods.headers.type'),
      t('common.headers.name'),
    ];
    const rowRenderer = (volume: VolumeType) => {
      const volumeType = Object.keys(volume).find((key) => key !== 'name');
      return [
        volume.name,
        volumeType,
        <Link
          key={`${volume.name}-link`}
          url={namespaceUrl(
            `${pluralize(volumeType?.toLowerCase() || '')}/${
              volume[volumeType as string].name ||
              volume[volumeType as string].secretName ||
              volume[volumeType as string].claimName
            }`,
          )}
        >
          {volume[volumeType as string].name ||
            volume[volumeType as string].secretName ||
            volume[volumeType as string].claimName}
        </Link>,
      ];
    };

    return (
      <GenericList
        key="volumes"
        title={t('pods.labels.volumes')}
        headerRenderer={headerRenderer}
        rowRenderer={rowRenderer as (entry: any) => ReactNode[]}
        entries={resource.spec.volumes}
      />
    );
  };

  const ExecIntoPod = (resource: Record<string, any>) => (
    <PodExecDialog
      open={execDialogOpen}
      close={() => setExecDialogOpen(false)}
      launchTerminal={() =>
        setShowTerminalState((prev) => ({ ...prev, isOpen: true }))
      }
      podResource={resource}
    />
  );

  const Containers = (resource: Record<string, any>) => (
    <ContainersData
      key="containers"
      type={t('pods.labels.containers')}
      containers={resource.spec.containers}
      statuses={resource.status.containerStatuses}
      onDebug={
        isTerminalEnabled
          ? (containerName) =>
              attachDebugContainer(resource as PodType, containerName)
          : undefined
      }
    />
  );
  const InitContainers = (resource: Record<string, any>) => (
    <ContainersData
      key="init-containers"
      type={t('pods.labels.init-containers')}
      containers={resource.spec.initContainers}
      statuses={resource.status.initContainerStatuses}
    />
  );

  return (
    <ResourceDetails
      headerActions={
        isTerminalEnabled && (
          <Button
            icon="command-line-interfaces"
            onClick={() => setExecDialogOpen(true)}
          >
            {t('terminal.exec.open')}
          </Button>
        )
      }
      customComponents={[
        VolumesList,
        Containers,
        InitContainers,
        Events,
      ].concat(isTerminalEnabled ? [ExecIntoPod] : [])}
      customColumns={customColumns}
      description={ResourceDescription}
      createResourceForm={PodCreate}
      statusBadge={(pod) => <PodStatus pod={pod} />}
      statusConditions={statusConditions as any}
      customStatusColumns={customStatusColumns}
      resourceName={resourceName}
      namespace={namespace}
      {...props}
    />
  );
}

export default PodDetails;
