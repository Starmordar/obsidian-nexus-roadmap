import { Container } from 'pixi.js';
import type { Graphics } from 'pixi.js';

import { getTopicStats } from '../../model/get-roadmap-stats.ts';
import { getWireRenderPriority } from '../../model/resolve-graph-highlight.ts';
import type { GraphHighlightMode } from '../../model/resolve-graph-highlight.ts';
import type {
  ComputedLayoutMetrics,
  RoadmapTopic,
  VaultRoadmapData,
} from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';
import type { PcbLayerBuildResult } from '../scene/scene-types.ts';

import { buildDistributionVias } from './build-distribution-vias.ts';
import { buildGuideRingsLayer } from './build-guide-rings.ts';
import { buildLayoutTrunks } from './build-layout-trunks.ts';
import { createOuterOrbitBackdrop } from './build-orbit-backdrops.ts';
import { buildSilkscreenZonesLayer } from './build-silkscreen-zones.ts';
import { buildTopicBusJunctions, buildTopicBusTraces } from './build-topic-bus.ts';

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

const PCB_SUBLAYER = { trunk: 1, busTraces: 2, busJunctions: 3, vias: 4 };

function buildPcbLayer({
  data,
  layoutMetrics,
  collapsedTopics,
  highlightMode,
  theme,
}: BuildPcbLayerOptions): PcbLayerBuildResult {
  const reviewTopicIds = collectReviewTopicIds(data.topics);
  const outerOrbit = createOuterOrbitBackdrop({ layoutMetrics, highlightMode, theme });
  const silkscreen = buildSilkscreenZonesLayer({
    zones: layoutMetrics.silkscreenZones,
    highlightMode,
    reviewTopicIds,
    theme,
  });
  const pcbLayer = new Container({ eventMode: 'none', interactiveChildren: false });

  const busTracesByTopic = new Map<string, Graphics[]>();
  const busJunctionsByTopic = new Map<string, Graphics[]>();
  const entries: PrioritizedWireEntry[] = [];

  const builtTrunks = buildLayoutTrunks({
    traces: layoutMetrics.trunkTraces ?? [],
    highlightMode,
    reviewTopicIds,
    theme,
  });
  for (const entry of builtTrunks.entries) {
    entries.push({ ...entry, subLayer: PCB_SUBLAYER.trunk });
  }

  const builtVias = buildDistributionVias({
    vias: layoutMetrics.distributionVias,
    highlightMode,
    reviewTopicIds,
    theme,
  });
  for (const entry of builtVias.entries) {
    entries.push({ ...entry, subLayer: PCB_SUBLAYER.vias });
  }

  for (const topic of data.topics) {
    if (collapsedTopics.has(topic.id)) continue;

    const priority = getWireRenderPriority(resolveTopicStatusKey(topic, theme));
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

  const ordered = entries.toSorted((a, b) => a.priority - b.priority || a.subLayer - b.subLayer);
  for (const entry of ordered) pcbLayer.addChild(entry.container);

  return {
    guideLayer: buildGuideRingsLayer(layoutMetrics, theme),
    silkscreenLayer: silkscreen.container,
    outerOrbitLayer: outerOrbit.container,
    pcbLayer,
    layoutTrunks: builtTrunks.visuals,
    distributionVias: builtVias.visuals,
    silkscreenZones: silkscreen.visuals,
    busTracesByTopic,
    busJunctionsByTopic,
    pulseTracks: builtTrunks.pulseTracks,
    syncOuterOrbitBackdrop: outerOrbit.sync,
  };
}

function collectReviewTopicIds(topics: RoadmapTopic[]): Set<string> {
  const reviewIds = new Set<string>();
  for (const topic of topics) {
    if (getTopicStats(topic).reviewCount > 0) reviewIds.add(topic.id);
  }
  return reviewIds;
}

function resolveTopicStatusKey(topic: RoadmapTopic, theme: GraphTheme) {
  const stats = getTopicStats(topic);
  return theme.palette.getStatusTheme({
    done: stats.totalDone,
    total: stats.totalItems,
    needsReview: stats.reviewCount > 0,
    isTopicHub: true,
  }).key;
}

export { buildPcbLayer };
export type { BuildPcbLayerOptions };
