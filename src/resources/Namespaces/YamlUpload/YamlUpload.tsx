import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Editor } from 'shared/components/MonacoEditorESM/Editor';
import jsyaml from 'js-yaml';

import { YamlFileUploader } from './YamlFileUploader';
import { OPERATION_STATE_INITIAL } from './YamlUploadDialog';
import { parseYamlResources } from './helpers';
import { FlexBox } from '@ui5/webcomponents-react';
import { KymaResourceType } from 'components/Modules/support';

type YamlUploadProps = {
  resourcesData: KymaResourceType[];
  setResourcesData: (data: KymaResourceType[]) => void;
  setLastOperationState: (state: string) => void;
};

function YamlUpload({
  resourcesData,
  setResourcesData,
  setLastOperationState,
}: YamlUploadProps) {
  const [error, setError] = useState<string | null>('');
  const [editor, setEditor] = useState<any | null>(null);
  const { t } = useTranslation();
  const yamlContentString = resourcesData
    ?.map((y) => jsyaml.dump(y, { noRefs: true }) || undefined)
    ?.join('---\n');

  useEffect(() => {
    if (!yamlContentString && editor) editor.getModel()?.setValue('');
  }, [editor, yamlContentString]);

  const updateYamlContent = useCallback(
    (text: string) => {
      const result = parseYamlResources(text);
      if (result.error !== undefined) {
        setError(result.error);
        return;
      }
      setLastOperationState(OPERATION_STATE_INITIAL);
      if (result.errorKey) {
        setError(t(result.errorKey));
      } else {
        setResourcesData(result.files as KymaResourceType[]);
        setError(null);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setLastOperationState, t],
  );

  return (
    <FlexBox
      style={{
        gap: '1rem',
        // when using solution from: https://github.com/microsoft/monaco-editor/issues/3393
        // the Monaco is able to decrease it's size after enlarging
        minWidth: 0, // https://github.com/microsoft/monaco-editor/issues/3393
        minHeight: 0,
      }}
      direction={'Column'}
    >
      <YamlFileUploader
        onYamlContentAdded={(val: any) => {
          updateYamlContent(val);
          editor?.getModel().setValue(val);
        }}
      />
      <p className="sap-margin-tiny">{t('upload-yaml.or-paste-here')}</p>
      <div
        className={'yaml-upload-modal__content'}
        style={{
          padding: '0.5rem',
          height: '100%',
        }}
      >
        <Editor
          autocompletionDisabled
          language="yaml"
          value={yamlContentString ?? ''}
          onChange={updateYamlContent}
          onMount={setEditor}
          error={error}
        />
      </div>
    </FlexBox>
  );
}

export default YamlUpload;
