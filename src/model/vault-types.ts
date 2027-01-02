type SectionPriority = 'required' | 'nice_to_have';

type SideQuestLifecycle = 'new' | 'in_progress' | 'freeform' | 'completed';

type StatusKey = 'unmapped' | 'not_started' | 'in_progress' | 'completed' | 'review';

type InspectorTab = 'roadmap' | 'notes';

type SelectedTarget =
  | { type: 'center'; id: 'center-2026' }
  | { type: 'topic'; id: string }
  | { type: 'section'; id: string }
  | { type: 'quest'; id: string }
  | { type: 'quests-log'; id: 'quests-log' }
  | { type: 'reviews-log'; id: 'reviews-log' };

interface FolderVisibilityOverrides {
  hidden: string[];
  shown: string[];
}

interface VaultFolderOption {
  path: string;
  name: string;
  roadmapCount: number;
  subfolderCount: number;
}

interface RoadmapPluginSettings {
  roadmapBasePath: string;
  roadmapFilename: string;
  sideQuestsFolder: string;
  scrollZoomStep: number;
  autoCollapseLeftSidebar: boolean;
  autoCollapseRightSidebar: boolean;
  drawerWidth: number;
  themeId: string;
  folderVisibility: Record<string, FolderVisibilityOverrides>;
}

interface RoadmapPluginHost {
  settings: RoadmapPluginSettings;
  saveSettings: (options?: { refresh?: boolean }) => Promise<void>;
}

interface ParsedWikilink {
  raw: string;
  linkTarget: string;
  notePath: string;
  noteName: string;
  heading: string;
  alias: string;
}

interface ParsedBullet {
  done: boolean;
  partTag: string;
  title: string;
  details: string;
  isDense: boolean;
  links: ParsedWikilink[];
}

interface LinkedNoteReference {
  heading: string;
  alias: string;
  itemTitle: string;
  done: boolean;
  linkTarget: string;
  marker?: 'arrow' | 'diamond';
}

interface LinkedNoteGroup {
  notePath: string;
  noteName: string;
  resolvedPath?: string;
  needsReview: boolean;
  references: LinkedNoteReference[];
}

interface NotePreviewSection {
  heading: string;
  level: number;
  body: string;
}

interface UnlinkedReviewNote {
  name: string;
  path: string;
}

interface ReviewNoteReference {
  kind: 'section' | 'topic' | 'quest';
  targetId: string;
  topicId?: string;
  label: string;
  sublabel?: string;
}

interface ReviewNoteEntry {
  key: string;
  noteName: string;
  notePath: string;
  resolvedPath?: string;
  sourcePath: string;
  isHeadingOnly?: boolean;
  references: ReviewNoteReference[];
}

export type {
  FolderVisibilityOverrides,
  InspectorTab,
  LinkedNoteGroup,
  LinkedNoteReference,
  NotePreviewSection,
  ParsedBullet,
  ParsedWikilink,
  ReviewNoteEntry,
  ReviewNoteReference,
  RoadmapPluginHost,
  RoadmapPluginSettings,
  SectionPriority,
  SelectedTarget,
  SideQuestLifecycle,
  StatusKey,
  UnlinkedReviewNote,
  VaultFolderOption,
};
