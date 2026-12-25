import { findQuestById, findSectionById, findTopicById } from './find-roadmap-target.ts';
import type { SelectedTarget, StatusKey, VaultRoadmapData } from './roadmap-types.ts';

type GraphHighlightMode =
  | { kind: 'none' }
  | { kind: 'review' }
  | { kind: 'outer-orbit' }
  | { kind: 'topic'; topicId: string }
  | { kind: 'quest'; questId: string; relatedTopicId: string | null };

interface TopicHubOpacityOptions {
  mode: GraphHighlightMode;
  topicId: string;
  hasReview: boolean;
}

interface SectionPillOpacityOptions {
  mode: GraphHighlightMode;
  topicId: string;
  needsReview: boolean;
}

interface SideQuestOpacityOptions {
  mode: GraphHighlightMode;
  questId: string;
  needsReview: boolean;
  relatedTopicId: string | null;
}

interface TrunkOpacityOptions {
  mode: GraphHighlightMode;
  topicId: string;
  hasReview: boolean;
  statusKey: string;
}

interface BusSegmentOpacityOptions {
  mode: GraphHighlightMode;
  topicId: string;
  isReview: boolean;
  isSpine: boolean;
  isOptional: boolean;
}

interface JunctionOpacityOptions {
  mode: GraphHighlightMode;
  topicId: string;
  isReview: boolean;
}

interface QuestTetherOpacityOptions {
  mode: GraphHighlightMode;
  questId: string;
  needsReview: boolean;
  relatedTopicId: string | null;
}

const NONE_HIGHLIGHT_MODE: GraphHighlightMode = { kind: 'none' };

/**
 * SVG paint order for wires (lower renders first/bottom, higher renders last/top):
 * unmapped (no roadmap) -> completed (green) -> not started -> in progress -> review (yellow).
 */
const WIRE_RENDER_PRIORITY: Record<StatusKey, number> = {
  unmapped: 0,
  completed: 1,
  not_started: 2,
  in_progress: 3,
  review: 4,
};

const HIGHLIGHT_OPACITY = {
  nodeFull: 1,
  nodeDimmed: 0.14,
  nodeOuterOrbitDimmed: 0.28,
  trunkDimmed: 0.1,
  trunkOuterOrbitDimmed: 0.16,
  trunkActive: 0.95,
  trunkProgress: 0.85,
  trunkRelated: 0.72,
  trunkDefault: 0.68,
  busDimmed: 0.08,
  busOuterOrbitDimmed: 0.14,
  busReview: 0.94,
  busSpine: 0.84,
  busOptional: 0.78,
  busDefault: 0.72,
  junctionDimmed: 0.08,
  junctionOuterOrbitDimmed: 0.14,
  junctionReview: 0.95,
  junctionDefault: 0.82,
  tetherDimmed: 0.08,
  tetherDefault: 0.45,
  tetherOuterOrbit: 0.55,
  tetherTopicFocused: 0.75,
  tetherSpotlight: 0.85,
};

/**
 * Derives the exclusive spotlight mode for an inspector/canvas selection target.
 */
function deriveHighlightModeForTarget(
  data: VaultRoadmapData,
  target: SelectedTarget,
): GraphHighlightMode {
  if (target.type === 'center') return NONE_HIGHLIGHT_MODE;

  if (target.type === 'quests-log') {
    return { kind: 'outer-orbit' };
  }

  if (target.type === 'reviews-log') {
    return { kind: 'review' };
  }

  if (target.type === 'topic') {
    return findTopicById(data, target.id)
      ? { kind: 'topic', topicId: target.id }
      : NONE_HIGHLIGHT_MODE;
  }

  if (target.type === 'section') {
    const found = findSectionById(data, target.id);

    return found ? { kind: 'topic', topicId: found.topic.id } : NONE_HIGHLIGHT_MODE;
  }

  if (target.type === 'quest') {
    const quest = findQuestById(data, target.id);

    return quest
      ? {
          kind: 'quest',
          questId: quest.id,
          relatedTopicId: quest.relatedTopicId ?? null,
        }
      : NONE_HIGHLIGHT_MODE;
  }

  return NONE_HIGHLIGHT_MODE;
}

/**
 * Ensures the active highlight mode stays valid after vault reloads or domain visibility changes.
 */
function reconcileHighlightMode(
  data: VaultRoadmapData,
  mode: GraphHighlightMode,
): GraphHighlightMode {
  if (mode.kind === 'none' || mode.kind === 'review' || mode.kind === 'outer-orbit') {
    return mode;
  }

  if (mode.kind === 'topic') {
    return findTopicById(data, mode.topicId) ? mode : NONE_HIGHLIGHT_MODE;
  }

  const quest = findQuestById(data, mode.questId);
  if (!quest) return NONE_HIGHLIGHT_MODE;

  return {
    kind: 'quest',
    questId: quest.id,
    relatedTopicId: quest.relatedTopicId ?? null,
  };
}

function toggleHighlightMode(
  current: GraphHighlightMode,
  next: GraphHighlightMode,
): GraphHighlightMode {
  return areHighlightModesEqual(current, next) ? NONE_HIGHLIGHT_MODE : next;
}

function areHighlightModesEqual(a: GraphHighlightMode, b: GraphHighlightMode): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'topic' && b.kind === 'topic') return a.topicId === b.topicId;
  if (a.kind === 'quest' && b.kind === 'quest') return a.questId === b.questId;

  return true;
}

function getTopicHubOpacity({ mode, topicId, hasReview }: TopicHubOpacityOptions): number {
  if (mode.kind === 'none') return HIGHLIGHT_OPACITY.nodeFull;
  if (mode.kind === 'review') {
    return hasReview ? HIGHLIGHT_OPACITY.nodeFull : HIGHLIGHT_OPACITY.nodeDimmed;
  }
  if (mode.kind === 'outer-orbit') return HIGHLIGHT_OPACITY.nodeOuterOrbitDimmed;
  if (mode.kind === 'topic') {
    return mode.topicId === topicId ? HIGHLIGHT_OPACITY.nodeFull : HIGHLIGHT_OPACITY.nodeDimmed;
  }

  return mode.relatedTopicId === topicId
    ? HIGHLIGHT_OPACITY.nodeFull
    : HIGHLIGHT_OPACITY.nodeDimmed;
}

function getSectionPillOpacity({
  mode,
  topicId,
  needsReview,
}: SectionPillOpacityOptions): number {
  if (mode.kind === 'none') return HIGHLIGHT_OPACITY.nodeFull;
  if (mode.kind === 'review') {
    return needsReview ? HIGHLIGHT_OPACITY.nodeFull : HIGHLIGHT_OPACITY.nodeDimmed;
  }
  if (mode.kind === 'outer-orbit') return HIGHLIGHT_OPACITY.nodeOuterOrbitDimmed;
  if (mode.kind === 'topic') {
    return mode.topicId === topicId ? HIGHLIGHT_OPACITY.nodeFull : HIGHLIGHT_OPACITY.nodeDimmed;
  }

  return HIGHLIGHT_OPACITY.nodeDimmed;
}

function getSideQuestOpacity({
  mode,
  questId,
  needsReview,
  relatedTopicId,
}: SideQuestOpacityOptions): number {
  if (mode.kind === 'none' || mode.kind === 'outer-orbit') return HIGHLIGHT_OPACITY.nodeFull;
  if (mode.kind === 'review') {
    return needsReview ? HIGHLIGHT_OPACITY.nodeFull : HIGHLIGHT_OPACITY.nodeDimmed;
  }
  if (mode.kind === 'topic') {
    return relatedTopicId === mode.topicId
      ? HIGHLIGHT_OPACITY.nodeFull
      : HIGHLIGHT_OPACITY.nodeDimmed;
  }

  return mode.questId === questId ? HIGHLIGHT_OPACITY.nodeFull : HIGHLIGHT_OPACITY.nodeDimmed;
}

function getTrunkOpacity({
  mode,
  topicId,
  hasReview,
  statusKey,
}: TrunkOpacityOptions): number {
  if (mode.kind === 'review') {
    return hasReview ? HIGHLIGHT_OPACITY.trunkActive : HIGHLIGHT_OPACITY.trunkDimmed;
  }
  if (mode.kind === 'outer-orbit') return HIGHLIGHT_OPACITY.trunkOuterOrbitDimmed;
  if (mode.kind === 'topic') {
    return mode.topicId === topicId
      ? HIGHLIGHT_OPACITY.trunkActive
      : HIGHLIGHT_OPACITY.trunkDimmed;
  }
  if (mode.kind === 'quest') {
    return mode.relatedTopicId === topicId
      ? HIGHLIGHT_OPACITY.trunkRelated
      : HIGHLIGHT_OPACITY.trunkDimmed;
  }

  if (hasReview) return HIGHLIGHT_OPACITY.trunkActive;
  if (statusKey === 'completed' || statusKey === 'in_progress') {
    return HIGHLIGHT_OPACITY.trunkProgress;
  }

  return HIGHLIGHT_OPACITY.trunkDefault;
}

function getBusSegmentOpacity({
  mode,
  topicId,
  isReview,
  isSpine,
  isOptional,
}: BusSegmentOpacityOptions): number {
  if (mode.kind === 'review') {
    return isReview ? HIGHLIGHT_OPACITY.busReview : HIGHLIGHT_OPACITY.busDimmed;
  }
  if (mode.kind === 'outer-orbit') return HIGHLIGHT_OPACITY.busOuterOrbitDimmed;
  if (mode.kind === 'topic' && mode.topicId !== topicId) return HIGHLIGHT_OPACITY.busDimmed;
  if (mode.kind === 'quest') return HIGHLIGHT_OPACITY.busDimmed;

  if (isReview) return HIGHLIGHT_OPACITY.busReview;
  if (isSpine) return HIGHLIGHT_OPACITY.busSpine;
  if (isOptional) return HIGHLIGHT_OPACITY.busOptional;

  return HIGHLIGHT_OPACITY.busDefault;
}

function getJunctionOpacity({
  mode,
  topicId,
  isReview,
}: JunctionOpacityOptions): number {
  if (mode.kind === 'review') {
    return isReview ? HIGHLIGHT_OPACITY.junctionReview : HIGHLIGHT_OPACITY.junctionDimmed;
  }
  if (mode.kind === 'outer-orbit') return HIGHLIGHT_OPACITY.junctionOuterOrbitDimmed;
  if (mode.kind === 'topic' && mode.topicId !== topicId) return HIGHLIGHT_OPACITY.junctionDimmed;
  if (mode.kind === 'quest') return HIGHLIGHT_OPACITY.junctionDimmed;

  return isReview ? HIGHLIGHT_OPACITY.junctionReview : HIGHLIGHT_OPACITY.junctionDefault;
}

function getQuestTetherOpacity({
  mode,
  questId,
  needsReview,
  relatedTopicId,
}: QuestTetherOpacityOptions): number {
  if (mode.kind === 'none') return HIGHLIGHT_OPACITY.tetherDefault;
  if (mode.kind === 'outer-orbit') return HIGHLIGHT_OPACITY.tetherOuterOrbit;
  if (mode.kind === 'review') {
    return needsReview ? HIGHLIGHT_OPACITY.tetherSpotlight : HIGHLIGHT_OPACITY.tetherDimmed;
  }
  if (mode.kind === 'topic') {
    return relatedTopicId === mode.topicId
      ? HIGHLIGHT_OPACITY.tetherTopicFocused
      : HIGHLIGHT_OPACITY.tetherDimmed;
  }

  return mode.questId === questId
    ? HIGHLIGHT_OPACITY.tetherSpotlight
    : HIGHLIGHT_OPACITY.tetherDimmed;
}

function getOuterOrbitBackdropState(mode: GraphHighlightMode): {
  highlightOuterOrbit: boolean;
  isTopicFocused: boolean;
} {
  return {
    highlightOuterOrbit: mode.kind === 'outer-orbit' || mode.kind === 'quest',
    isTopicFocused: mode.kind === 'topic' || mode.kind === 'review',
  };
}

function getWireRenderPriority(statusKey: StatusKey): number {
  return WIRE_RENDER_PRIORITY[statusKey];
}

export {
  NONE_HIGHLIGHT_MODE,
  WIRE_RENDER_PRIORITY,
  areHighlightModesEqual,
  deriveHighlightModeForTarget,
  getBusSegmentOpacity,
  getJunctionOpacity,
  getOuterOrbitBackdropState,
  getQuestTetherOpacity,
  getSectionPillOpacity,
  getSideQuestOpacity,
  getTopicHubOpacity,
  getTrunkOpacity,
  getWireRenderPriority,
  reconcileHighlightMode,
  toggleHighlightMode,
};
export type {
  BusSegmentOpacityOptions,
  GraphHighlightMode,
  JunctionOpacityOptions,
  QuestTetherOpacityOptions,
  SectionPillOpacityOptions,
  SideQuestOpacityOptions,
  TopicHubOpacityOptions,
  TrunkOpacityOptions,
};
