import pluralize from 'pluralize';
import jsyaml from 'js-yaml';

type YamlDocument = Record<string, any> | null;

type ParseYamlResourcesResult =
  { files: YamlDocument[] } | { errorKey: string } | { error: string };

type ResourceLocation = {
  apiVersion?: string;
  group?: string;
  version?: string;
  kind?: string;
  metadata?: { namespace?: string };
};

const isK8sResource = (resource: YamlDocument) => {
  if (!resource) return true;
  return !!(resource.apiVersion && resource.kind && resource.metadata);
};

export const parseYamlResources = (
  yamlString: string,
): ParseYamlResourcesResult => {
  try {
    const files = jsyaml.loadAll(yamlString);
    if (files.some((file) => typeof file !== 'object')) {
      return { errorKey: 'clusters.wizard.not-an-object' };
    }
    // Only objects and null (empty documents) are left after the check above.
    const documents = files as YamlDocument[];
    if (documents.some((file) => !isK8sResource(file))) {
      return { errorKey: 'upload-yaml.messages.not-a-k8s-resource' };
    }
    return { files: documents };
  } catch (err) {
    const message = (err as Error)?.message ?? '';
    const newlineIndex = message.indexOf('\n');
    return {
      error: newlineIndex === -1 ? message : message.substring(0, newlineIndex),
    };
  }
};

export const getResourceKindUrl = (resource: ResourceLocation) => {
  const apiVersion =
    resource?.apiVersion || `${resource?.group}/${resource?.version}`;
  return `/${apiVersion === 'v1' ? 'api' : 'apis'}/${apiVersion}`;
};

export const getResourceUrl = (
  resource: ResourceLocation,
  namespace?: string | null,
) => {
  if (namespace === undefined || namespace === null) {
    namespace = resource?.metadata?.namespace;
  }

  const apiPath = getResourceKindUrl(resource);
  const namespacePart = namespace ? `/namespaces/${namespace}` : '';
  const resourceType = pluralize(resource?.kind?.toLowerCase() || '');
  return `${apiPath}${namespacePart}/${resourceType}`;
};
