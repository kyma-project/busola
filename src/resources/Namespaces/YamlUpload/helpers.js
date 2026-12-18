import pluralize from 'pluralize';
import jsyaml from 'js-yaml';

const isK8sResource = (resource) => {
  if (!resource) return true;
  return resource.apiVersion && resource.kind && resource.metadata;
};

export const parseYamlResources = (yamlString) => {
  try {
    const files = jsyaml.loadAll(yamlString);
    if (files.some((file) => typeof file !== 'object')) {
      return { errorKey: 'clusters.wizard.not-an-object' };
    }
    if (files.some((file) => !isK8sResource(file))) {
      return { errorKey: 'upload-yaml.messages.not-a-k8s-resource' };
    }
    return { files };
  } catch (err) {
    const message = err?.message ?? '';
    const newlineIndex = message.indexOf('\n');
    return {
      error: newlineIndex === -1 ? message : message.substring(0, newlineIndex),
    };
  }
};

export const getResourceKindUrl = (resource) => {
  const apiVersion =
    resource?.apiVersion || `${resource?.group}/${resource?.version}`;
  return `/${apiVersion === 'v1' ? 'api' : 'apis'}/${apiVersion}`;
};

export const getResourceUrl = (resource, namespace) => {
  if (namespace === undefined || namespace === null) {
    namespace = resource?.metadata?.namespace;
  }

  const apiPath = getResourceKindUrl(resource);
  const namespacePart = namespace ? `/namespaces/${namespace}` : '';
  const resourceType = pluralize(resource?.kind?.toLowerCase() || '');
  return `${apiPath}${namespacePart}/${resourceType}`;
};
