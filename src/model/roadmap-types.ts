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

interface Point2D {
  x: number;
  y: number;
}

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

interface RoadmapSection {
  id: string;
  topicId: string;
  label: string;
  rawHeading: string;
  priority: SectionPriority;
  sourcePath: string;
  items: ParsedBullet[];
  linkedNotes: LinkedNoteGroup[];
  needsReview: boolean;
  x: number;
  y: number;
}

interface SectionTraceSegment {
  points: string;
  color: string;
  width: number;
  dashed: boolean;
  statusKey: StatusKey;
  isReview: boolean;
  isOptional: boolean;
  isSpine: boolean;
  sectionIds: string[];
}

interface SectionBusJunction {
  x: number;
  y: number;
  color: string;
  statusKey: StatusKey;
  isReview: boolean;
  sectionIds: string[];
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

interface RoadmapTopic {
  id: string;
  label: string;
  shortLabel: string;
  serial: string;
  folder: string | null;
  sourcePath: string | null;
  hasRoadmapFile: boolean;
  isDefaultHidden?: boolean;
  sections: RoadmapSection[];
  unlinkedReviewNotes?: UnlinkedReviewNote[];
  angle: number;
  x: number;
  y: number;
  radius?: number;
  sectorSpan?: number;
  scale?: number;
  sizeNorm?: number;
  busTraces?: SectionTraceSegment[];
  busJunctions?: SectionBusJunction[];
}

interface SideQuest {
  id: string;
  serial: string;
  label: string;
  folderPath: string;
  sourcePath: string;
  hasChecklist: boolean;
  archived: boolean;
  relatedTopicId?: string;
  items: ParsedBullet[];
  linkedNotes: LinkedNoteGroup[];
  needsReview: boolean;
  total: number;
  done: number;
  pct: number;
  lifecycle: SideQuestLifecycle;
  x: number;
  y: number;
}

interface VaultRoadmapData {
  topics: RoadmapTopic[];
  hiddenTopics?: RoadmapTopic[];
  sideQuests: SideQuest[];
}

interface NotePreviewSection {
  heading: string;
  level: number;
  body: string;
}

interface StatusTheme {
  key: StatusKey;
  border: string;
  fill: string;
  text: string;
  art: string;
  bar: string;
  trace: string;
  dashed: boolean;
}

interface TrunkRibbonProfile {
  offsets: number[];
  weights: number[];
  backingWidth: number;
}

interface SectionStats {
  total: number;
  done: number;
  pct: number;
  isEmpty: boolean;
}

interface TopicStats {
  reqDone: number;
  reqTotal: number;
  reqPct: number;
  niceDone: number;
  niceTotal: number;
  nicePct: number;
  totalDone: number;
  totalItems: number;
  totalPct: number;
  reviewCount: number;
}

interface OverallStats {
  reqDone: number;
  reqTotal: number;
  reqPct: number;
  niceDone: number;
  niceTotal: number;
  nicePct: number;
  reviewCount: number;
  activeQuests: number;
  doneQuests: number;
}

interface ComputedLayoutMetrics {
  topicRingR: number;
  topicMinR: number;
  topicMaxR: number;
  secGuideR: number;
  outerOrbitR: number;
  completedRimR: number;
  maxRadius: number;
}

export type {
  ComputedLayoutMetrics,
  FolderVisibilityOverrides,
  InspectorTab,
  LinkedNoteGroup,
  LinkedNoteReference,
  NotePreviewSection,
  OverallStats,
  ParsedBullet,
  ParsedWikilink,
  Point2D,
  ReviewNoteEntry,
  ReviewNoteReference,
  RoadmapPluginHost,
  RoadmapPluginSettings,
  RoadmapSection,
  RoadmapTopic,
  SectionBusJunction,
  SectionPriority,
  SectionStats,
  SectionTraceSegment,
  SelectedTarget,
  SideQuest,
  SideQuestLifecycle,
  StatusKey,
  StatusTheme,
  TopicStats,
  TrunkRibbonProfile,
  UnlinkedReviewNote,
  VaultFolderOption,
  VaultRoadmapData,
};
