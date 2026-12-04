import { createContext, ReactNode, useMemo } from 'react';

import {
  useExternalCommunityModulesQuery,
  useModulesReleaseQuery,
  useModuleTemplatesQuery,
} from '../kymaModulesQueries';
import {
  ModuleReleaseMetas,
  ModuleTemplateType,
  splitModuleTemplates,
} from '../support';
import { useGetAllSourceYAMLModuleTemplates } from '../hooks';

type ModuleTemplatesContextType = {
  moduleTemplatesLoading: boolean;
  moduleReleaseMetas: { items: ModuleReleaseMetas[] } | null;
  moduleReleaseMetasLoading: boolean;
  communityModuleTemplates: { items: ModuleTemplateType[] };
  moduleTemplates: { items: ModuleTemplateType[] };
  preloadedCommunityTemplates: ModuleTemplateType[];
};

export const ModuleTemplatesContext = createContext<ModuleTemplatesContextType>(
  {
    moduleTemplatesLoading: false,
    moduleReleaseMetas: { items: [] },
    moduleReleaseMetasLoading: false,
    communityModuleTemplates: { items: [] },
    moduleTemplates: { items: [] },
    preloadedCommunityTemplates: [],
  },
);

export function ModuleTemplatesContextProvider({
  children,
  pollingInterval,
}: {
  children: ReactNode;
  pollingInterval?: number;
}) {
  const { data: allModuleTemplates, loading: moduleTemplatesLoading } =
    useModuleTemplatesQuery({ pollingInterval });

  const {
    data: externalCommunityModuleTemplates,
    loading: communityModuleTemplatesLoading,
  } = useExternalCommunityModulesQuery() as {
    data: ModuleTemplateType[] | null;
    loading: boolean;
  };

  const installedSourceURLs = useMemo(() => {
    const defaultURL =
      'https://kyma-project.github.io/community-modules/all-modules.yaml';
    const sources = (allModuleTemplates?.items || [])
      .map((item) => item?.metadata?.annotations?.source)
      .filter((url) => url && url !== defaultURL);
    return [...new Set(sources)];
  }, [allModuleTemplates?.items]);

  const { resources: additionalSourceTemplates } =
    useGetAllSourceYAMLModuleTemplates(installedSourceURLs);

  const checkedModuleTemplates = useMemo((): ModuleTemplateType[] => {
    if (!moduleTemplatesLoading && !communityModuleTemplatesLoading)
      return [
        ...(externalCommunityModuleTemplates?.flatMap(
          (res: any) => res.value,
        ) ?? []),
      ] as any;
    return [];
  }, [
    externalCommunityModuleTemplates,
    moduleTemplatesLoading,
    communityModuleTemplatesLoading,
  ]);

  const preloadedCommunityTemplates: ModuleTemplateType[] = useMemo(
    () =>
      [
        ...(externalCommunityModuleTemplates?.flatMap(
          (res: any) => res.value,
        ) ?? []),
        ...additionalSourceTemplates,
      ] as any,
    [externalCommunityModuleTemplates, additionalSourceTemplates],
  );

  const mergedModuleTemplates = useMemo(
    () => ({
      items: [
        ...(allModuleTemplates?.items || []),
        ...(checkedModuleTemplates || []),
      ],
    }),
    [allModuleTemplates?.items, checkedModuleTemplates],
  );

  const { data: moduleReleaseMetas, loading: moduleReleaseMetasLoading } =
    useModulesReleaseQuery({ pollingInterval });

  const {
    communityTemplates: communityModuleTemplates,
    kymaTemplates: moduleTemplates,
  } = useMemo(
    () => splitModuleTemplates(mergedModuleTemplates),
    [mergedModuleTemplates],
  );

  const contextValue = useMemo(
    () => ({
      moduleTemplates,
      moduleReleaseMetas,
      moduleReleaseMetasLoading,
      moduleTemplatesLoading:
        moduleTemplatesLoading || communityModuleTemplatesLoading,
      communityModuleTemplates,
      preloadedCommunityTemplates,
    }),
    [
      moduleTemplates,
      moduleReleaseMetas,
      moduleReleaseMetasLoading,
      moduleTemplatesLoading,
      communityModuleTemplatesLoading,
      communityModuleTemplates,
      preloadedCommunityTemplates,
    ],
  );

  return (
    <ModuleTemplatesContext.Provider value={contextValue}>
      {children}
    </ModuleTemplatesContext.Provider>
  );
}
