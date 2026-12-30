import { TFunction } from 'i18next';
import { NavNode } from 'state/types';
import { useClustersInfoType } from 'state/utils/getClustersInfo';
import { K8sResource } from 'types';

export const LOADING_INDICATOR = 'LOADING_INDICATOR';
export const SCREEN_SIZE_BREAKPOINT_M = 1100;

export type CommandPaletteContext = {
  fetch: (relativeUrl: string) => Promise<any>;
  namespace: string | null;
  clusterNames: string[];
  activeClusterName: string | undefined;
  query: string;
  tokens: string[];
  clusterNodes: NavNode[];
  namespaceNodes: NavNode[];
  hiddenNamespaces: string[];
  showHiddenNamespaces: boolean;
  resourceCache: Record<string, K8sResource[]>;
  updateResourceCache: (key: string, resources: K8sResource[]) => void;
  t: TFunction<'translation', undefined>;
  setOpenSettingsModal: (open: boolean) => void;
  setShowYamlUpload: (show: boolean) => void;
  clustersInfo: useClustersInfoType;
  navigate: (_: string) => void;
};

type CRHelpEntries = {
  name: string;
  shortNames: string[];
};

type OthersHelpEntries = {
  name: string;
  alias: string;
  description: string;
};

export type NavigationHelpEntries = {
  name: string;
  aliases?: string[];
};

export type HelpEntries = {
  crds: CRHelpEntries[];
  navigation: NavigationHelpEntries[];
  others: OthersHelpEntries[];
};

export type ResultItem = {
  label: string;
  category?: string;
  query: string;
  onActivate: () => boolean | void;
  customActionText?: string;
  aliases?: string[];
  type?: undefined;
};

export type LoadingIndicator = {
  type: typeof LOADING_INDICATOR;
};

export type Result = ResultItem | LoadingIndicator;

export type Handler = {
  getSuggestion: (ctx: CommandPaletteContext) => string | undefined;
  getAutocompleteEntries: (ctx: CommandPaletteContext) => string[] | null;
  fetchResources?: (ctx: CommandPaletteContext) => Promise<any>;
  getNavigationHelp?: (ctx: CommandPaletteContext) => NavigationHelpEntries[];
  getOthersHelp?: (ctx: CommandPaletteContext) => OthersHelpEntries[];
  getCRsHelp?: (ctx: CommandPaletteContext) => CRHelpEntries[];
  createResults: (ctx: CommandPaletteContext) => Result[] | null;
};
