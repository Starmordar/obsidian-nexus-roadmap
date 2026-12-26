import type { GraphHighlightMode } from '../../model/resolve-graph-highlight.ts';
import type {
  InspectorTab,
  RoadmapPluginSettings,
  SelectedTarget,
  VaultFolderOption,
  VaultRoadmapData,
} from '../../model/roadmap-types.ts';
import type {
  RoadmapSearchEntry,
  SearchMatchHint,
} from '../../model/search-roadmap-nodes.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';
import type { PlatformShortcuts } from '../shared/platform.ts';

type ActiveOverlay = 'none' | 'folder' | 'quick-jump' | 'legend';
type OverlayKind = Exclude<ActiveOverlay, 'none'>;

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

interface JumpNoteOptions {
  notePath?: string | null;
  heading?: string | null;
}

interface JumpToSearchEntryOptions {
  entry: RoadmapSearchEntry;
  matchHint?: SearchMatchHint | null;
  openMatchedNote?: boolean;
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
  activeOverlay: ActiveOverlay;
  isLoading: boolean;
  isDrawerOpen: boolean;
  drawerWidth: number;
  allCollapsed: boolean;
  reloadVersion: number;
  tooltip: TooltipState;
}

interface SkillTreeHostActions {
  isMac?: boolean;
  onCanvasReady: (canvasWrapper: HTMLElement) => void;
  onCanvasResize: () => void;
  onSelectTarget: (target: SelectedTarget, options?: { resetTab?: boolean }) => void;
  onClearHighlight: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
  onToggleAllTopics: () => void;
  onExpandTopic: (topicId: string) => void;
  onFocusNode: (x: number, y: number, scale?: number) => void;
  onFocusTopic: (topicId: string) => void;
  onDrawerWidthCommit: (width: number) => void;
  onGetFolderOptions: () => VaultFolderOption[];
  onSwitchRootFolder: (folderPath: string) => void;
  onSetTopicVisibility: (folderName: string, isVisible: boolean) => void;
  onOpenLink: (linkTarget: string, sourcePath: string, newLeaf: boolean) => void;
  loadPreview: (options: {
    notePath: string;
    sourcePath: string;
    resolvedPath?: string;
  }) => Promise<PreviewLoadResult>;
  renderMarkdown: (options: RenderMarkdownOptions) => Promise<void>;
  onDisposePreview?: () => void;
}

type UiControllerHost = Pick<
  SkillTreeHostActions,
  | 'onSelectTarget'
  | 'onClearHighlight'
  | 'onExpandTopic'
  | 'onFocusNode'
  | 'onFocusTopic'
  | 'onDisposePreview'
>;

interface SkillTreeUiController {
  openOverlay: (overlay: OverlayKind) => void;
  closeOverlay: (overlay?: OverlayKind) => void;
  toggleOverlay: (overlay: OverlayKind) => void;
  openDrawer: () => void;
  closeDrawer: () => void;
  toggleDrawer: () => void;
  setInspectorTab: (tab: InspectorTab, activeNotePath?: string | null) => void;
  openNotesTab: (fallbackNotePath?: string | null) => void;
  selectPreviewNote: (notePath: string | null, heading?: string | null) => void;
  previewNote: (notePath: string | null, heading?: string | null) => void;
  toggleDenseItem: (key: string) => void;
  selectCore: () => void;
  toggleReviewFilter: () => void;
  toggleSideQuestsLog: () => void;
  jumpToTopic: (topicId: string) => void;
  jumpToSection: (sectionId: string, options?: JumpNoteOptions) => void;
  jumpToQuest: (questId: string, options?: JumpNoteOptions) => void;
  jumpToSearchEntry: (options: JumpToSearchEntryOptions) => void;
}

interface SkillTreeContextValue {
  ui: SkillTreeUiState;
  controller: SkillTreeUiController;
  host: SkillTreeHostActions;
  shortcuts: PlatformShortcuts;
}

export type {
  ActiveOverlay,
  JumpNoteOptions,
  JumpToSearchEntryOptions,
  OverlayKind,
  PreviewLoadResult,
  RenderMarkdownOptions,
  SkillTreeContextValue,
  SkillTreeHostActions,
  SkillTreeUiController,
  SkillTreeUiState,
  TooltipState,
  UiControllerHost,
};
