import { useAtomValue } from 'jotai';
import {
  DEFAULT_K8S_NAMESPACE,
  ModuleTemplateType,
} from 'components/Modules/support';
import {
  installCommunityModule,
  uploadResource,
} from 'components/Modules/community/communityModulesInstallHelpers';
import { useSingleGet } from 'shared/hooks/BackendAPI/useGet';
import { useUpdate } from 'shared/hooks/BackendAPI/useMutation';
import { usePost } from 'shared/hooks/BackendAPI/usePost';
import { allNodesAtomSync } from 'state/navigation/allNodesAtom';

// The template poll can unmount the update buttons mid-update, so the returned
// function must not depend on component state or effects.
export const useUpdateCommunityModules = () => {
  const postRequest = usePost();
  const patchRequest = useUpdate();
  const singleGet = useSingleGet();
  const allNodes = useAtomValue(allNodesAtomSync);
  const clusterNodes = allNodes.filter((node) => !node.namespaced);
  const namespaceNodes = allNodes.filter((node) => node.namespaced);

  const updateModule = async (moduleTpl: ModuleTemplateType) => {
    await installCommunityModule(
      moduleTpl,
      clusterNodes,
      namespaceNodes,
      postRequest,
      patchRequest,
      singleGet,
      () => {},
    );

    if (moduleTpl.metadata.creationTimestamp !== undefined) return;

    const uploaded = await uploadResource(
      // uploadResource writes a resourceVersion into the object it gets
      { value: structuredClone(moduleTpl) },
      DEFAULT_K8S_NAMESPACE,
      clusterNodes,
      namespaceNodes,
      postRequest,
      patchRequest,
      singleGet,
    );
    if (uploaded === false) {
      throw new Error(`Upload failed: ${moduleTpl.metadata.name}`);
    }
  };

  return async (moduleTpls: ModuleTemplateType[]) => {
    await Promise.all(moduleTpls.map(updateModule));
  };
};
