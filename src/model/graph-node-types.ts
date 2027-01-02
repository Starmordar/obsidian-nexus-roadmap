import type {
  LinkedNoteGroup,
  ParsedBullet,
  SectionPriority,
  SideQuestLifecycle,
  StatusKey,
  UnlinkedReviewNote,
} from './vault-types.ts';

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

export type {
  RoadmapSection,
  RoadmapTopic,
  SectionBusJunction,
  SectionTraceSegment,
  SideQuest,
  VaultRoadmapData,
};
