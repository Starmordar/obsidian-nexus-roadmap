import { Container } from 'pixi.js';
import type { Graphics } from 'pixi.js';

import { getTopicStats } from '../../model/get-roadmap-stats.ts';
import { getWireRenderPriority } from '../../model/resolve-graph-highlight.ts';
import type { GraphHighlightMode } from '../../model/resolve-graph-highlight.ts';
import type {
  ComputedLayoutMetrics,
  RoadmapTopic,
  SideQuest,
  StatusKey,
  VaultRoadmapData,
} from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';
import { createSampledPolyline, parseHexColor } from '../draw/parse-graph-geometry.ts';
import type { PcbLayerBuildResult, PulseTrack } from '../scene/scene-types.ts';

import { buildGuideRingsLayer } from './build-guide-rings.ts';
import { createOuterOrbitBackdrop } from './build-orbit-backdrops.ts';
import { buildTopicBusJunctions, buildTopicBusTraces } from './build-topic-bus.ts';
import { buildQuestTether, buildTopicTrunk } from './build-trunk-and-tether.ts';

interface BuildPcbLayerOptions {
  data: VaultRoadmapData;
  layoutMetrics: ComputedLayoutMetrics;
  collapsedTopics: Set<string>;
  highlightMode: GraphHighlightMode;
  theme: GraphTheme;
}

interface PrioritizedWireEntry {
  priority: number;
  subLayer: number;
  container: Container;
}

const PCB_SUBLAYER = { questTether: 0, trunk: 1, busTraces: 2, busJunctions: 3 };

function buildPcbLayer({
  data,
  layoutMetrics,
  collapsedTopics,
  highlightMode,
  theme,
}: BuildPcbLayerOptions): PcbLayerBuildResult {
  const outerOrbit = createOuterOrbitBackdrop({ layoutMetrics, highlightMode, theme });
  const pcbLayer = new Container({ eventMode: 'none', interactiveChildren: false });

  const trunkContainersByTopic = new Map<string, Container>();
  const busTracesByTopic = new Map<string, Graphics[]>();
  const busJunctionsByTopic = new Map<string, Graphics[]>();
  const tethersByQuest = new Map<string, Graphics>();
  const pulseTracks: PulseTrack[] = [];
  const entries: PrioritizedWireEntry[] = [];

  for (let topicIdx = 0; topicIdx < data.topics.length; topicIdx++) {
    const topic = data.topics[topicIdx];
    const { hasReview, isStubTopic, statusTheme } = resolveTopicWireStatus(topic, theme);
    const priority = getWireRenderPriority(statusTheme.key);

    const { container: trunkContainer, centerPoints } = buildTopicTrunk({
      topic,
      hasReview,
      isStubTopic,
      statusTheme,
      highlightMode,
      theme,
    });
    trunkContainersByTopic.set(topic.id, trunkContainer);
    entries.push({ priority, subLayer: PCB_SUBLAYER.trunk, container: trunkContainer });

    if (statusTheme.key === 'in_progress' || hasReview) {
      pulseTracks.push({
        polyline: createSampledPolyline(centerPoints),
        color: parseHexColor(statusTheme.trace),
        speed: hasReview ? 0.34 : 0.22,
        phase: (topicIdx * 0.27) % 1,
        topicId: topic.id,
        isReview: hasReview,
      });
    }

    if (collapsedTopics.has(topic.id)) continue;

    const busTraces = buildTopicBusTraces(topic, highlightMode);
    if (busTraces.graphics.length > 0) {
      busTracesByTopic.set(topic.id, busTraces.graphics);
      entries.push({ priority, subLayer: PCB_SUBLAYER.busTraces, container: busTraces.container });
    }

    const busJunctions = buildTopicBusJunctions({ topic, highlightMode, theme });
    if (busJunctions.graphics.length > 0) {
      busJunctionsByTopic.set(topic.id, busJunctions.graphics);
      entries.push({
        priority,
        subLayer: PCB_SUBLAYER.busJunctions,
        container: busJunctions.container,
      });
    }
  }

  for (const quest of data.sideQuests) {
    const tether = buildQuestTether({ data, quest, highlightMode, theme });
    if (!tether) continue;
    tethersByQuest.set(quest.id, tether);
    entries.push({
      priority: getWireRenderPriority(getQuestWireStatusKey(quest)),
      subLayer: PCB_SUBLAYER.questTether,
      container: tether,
    });
  }

  const ordered = entries.toSorted((a, b) => a.priority - b.priority || a.subLayer - b.subLayer);
  for (const entry of ordered) pcbLayer.addChild(entry.container);

  return {
    guideLayer: buildGuideRingsLayer(layoutMetrics, theme),
    outerOrbitLayer: outerOrbit.container,
    pcbLayer,
    trunkContainersByTopic,
    busTracesByTopic,
    busJunctionsByTopic,
    tethersByQuest,
    pulseTracks,
    syncOuterOrbitBackdrop: outerOrbit.sync,
  };
}

function resolveTopicWireStatus(topic: RoadmapTopic, theme: GraphTheme) {
  const stats = getTopicStats(topic);
  const hasReview = stats.reviewCount > 0;
  const statusTheme = theme.palette.getStatusTheme({
    done: stats.totalDone,
    total: stats.totalItems,
    needsReview: hasReview,
    isTopicHub: true,
  });
  const isStubTopic =
    !topic.hasRoadmapFile || (stats.totalItems === 0 && topic.sections.length === 0);

  return { hasReview, isStubTopic, statusTheme };
}

function getQuestWireStatusKey(quest: SideQuest): StatusKey {
  if (quest.needsReview) return 'review';
  return quest.lifecycle === 'new' ? 'not_started' : 'in_progress';
}

export { buildPcbLayer };
export type { BuildPcbLayerOptions };
