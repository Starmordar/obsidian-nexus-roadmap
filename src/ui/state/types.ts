import type { GraphHighlightMode } from '../../model/resolve-graph-highlight.ts';
import type {
  InspectorTab,
  RoadmapPluginSettings,
  SelectedTarget,
  VaultFolderOption,
  VaultRoadmapData,
} from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';

interface TooltipState {
  visible: boolean;
  type: SelectedTarget['type'];
  id: string;
  x: number;
  y: number;
}

interface PreviewLoadResult {
  file: { basename: string; path: string } | null;
  markdown: string;
}

interface RenderMarkdownOptions {
  markdown: string;
  containerEl: HTMLElement;
  sourcePath: string;
}

interface SkillTreeUiState {
  data: VaultRoadmapData;
  settings: RoadmapPluginSettings;
  theme: GraphTheme;
  selectedTarget: SelectedTarget;
  highlightMode: GraphHighlightMode;
  inspectorTab: InspectorTab;
  activeNotePath: string | null;
  highlightedHeading: string | null;
  expandedDenseItems: Record<string, boolean>;
  isLoading: boolean;
  isDrawerOpen: boolean;
  drawerWidth: number;
  allCollapsed: boolean;
  reloadVersion: number;
  tooltip: TooltipState;
}

interface SkillTreeUiActions {
  onCanvasReady: (canvasWrapper: HTMLElement) => void;
  onSelectTarget: (target: SelectedTarget, options?: { resetTab?: boolean }) => void;
  onSelectCore: () => void;
  onToggleReviewFilter: () => void;
  onOpenSideQuestsLog: () => void;
  onClearHighlight: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
  onToggleAllTopics: () => void;
  onOpenDrawer: () => void;
  onCloseDrawer: () => void;
  onDrawerWidthCommit: (width: number) => void;
  onCanvasResize: () => void;
  onGetFolderOptions: () => VaultFolderOption[];
  onSwitchRootFolder: (folderPath: string) => void;
  onSetTopicVisibility: (folderName: string, isVisible: boolean) => void;
  onExpandTopic: (topicId: string) => void;
  onFocusNode: (x: number, y: number, scale?: number) => void;
  onFocusTopic: (topicId: string) => void;
  onOpenLink: (linkTarget: string, sourcePath: string, newLeaf: boolean) => void;
  onSetInspectorTab: (tab: InspectorTab, activeNotePath?: string | null) => void;
  onSelectPreviewNote: (notePath: string | null, heading?: string | null) => void;
  onToggleDenseItem: (key: string) => void;
  loadPreview: (options: {
    notePath: string;
    sourcePath: string;
    resolvedPath?: string;
  }) => Promise<PreviewLoadResult>;
  renderMarkdown: (options: RenderMarkdownOptions) => Promise<void>;
}

interface SkillTreeContextValue {
  ui: SkillTreeUiState;
  actions: SkillTreeUiActions;
}

export type {
  PreviewLoadResult,
  RenderMarkdownOptions,
  SkillTreeContextValue,
  SkillTreeUiActions,
  SkillTreeUiState,
  TooltipState,
};
