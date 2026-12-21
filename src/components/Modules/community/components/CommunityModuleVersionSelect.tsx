import { FormItem, Label, Option, Select } from '@ui5/webcomponents-react';
import { ModuleDisplayInfo } from 'components/Modules/community/communityModulesHelpers';

export type ModuleInfoProps = {
  module: ModuleDisplayInfo;
  onChange: (_?: string) => void;
};

export default function CommunityModuleVersionSelect({
  module,
  onChange,
}: ModuleInfoProps) {
  const installedVersion = module.versions.find((v) => v.installed);
  if (!installedVersion) {
    return <></>;
  }

  return (
    <FormItem labelContent={<Label showColon>{module.name}</Label>}>
      <Select
        accessibleName={`${module.name} version select`}
        onChange={(event) => {
          onChange(event.detail.selectedOption.value);
        }}
        value={`${installedVersion.moduleTemplate.name}|${installedVersion.moduleTemplate.namespace}`}
        className="channel-select"
      >
        {module.versions?.map((version, idx) => (
          <Option
            selected={version.installed}
            key={`${idx}-${installedVersion.moduleTemplate.name}|${installedVersion.moduleTemplate.namespace}`}
            value={`${version.moduleTemplate.name}|${version.moduleTemplate.namespace}`}
          >
            {/* Show the namespace to disambiguate the same module installed in multiple namespaces */}
            {`${version.textToDisplay}${version.moduleTemplate.namespace ? ` (namespace: ${version.moduleTemplate.namespace})` : ''}`}
          </Option>
        ))}
      </Select>
    </FormItem>
  );
}
