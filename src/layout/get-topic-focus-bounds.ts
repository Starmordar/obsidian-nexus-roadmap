import {
  PILL_H,
  PILL_W,
  TOPIC_HUB_H,
  TOPIC_HUB_TAB_H,
  TOPIC_HUB_W,
} from '../config/layout-config.ts';
import type {
  ComputedLayoutMetrics,
  LayoutSilkscreenZone,
  RoadmapTopic,
} from '../model/roadmap-types.ts';

interface FocusBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

interface TopicFocusBoundsOptions {
  silkscreenZone?: LayoutSilkscreenZone;
  layoutMetrics?: ComputedLayoutMetrics;
  includeTopTab?: boolean;
}

/**
 * Computes the world-space bounding box covering a domain hub and all of its
 * currently visible section pills (plus optional silkscreen zone) so camera focus
 * frames the whole branch cleanly across radial, spine, and motherboard layouts.
 */
function getTopicFocusBounds(
  topic: RoadmapTopic,
  isCollapsed: boolean,
  options?: TopicFocusBoundsOptions,
): FocusBounds {
  const scale = topic.scale ?? 1;
  const halfHubW = (TOPIC_HUB_W / 2) * scale;
  const halfHubH = (TOPIC_HUB_H / 2) * scale;
  const tabExtra = options?.includeTopTab ? TOPIC_HUB_TAB_H * scale : 0;

  let minX = topic.x - halfHubW;
  let maxX = topic.x + halfHubW;
  let minY = topic.y - halfHubH - tabExtra;
  let maxY = topic.y + halfHubH;

  if (isCollapsed || topic.sections.length === 0) {
    return { minX, maxX, minY, maxY };
  }

  const halfPillW = PILL_W / 2;
  const halfPillH = PILL_H / 2;

  for (const section of topic.sections) {
    minX = Math.min(minX, section.x - halfPillW);
    maxX = Math.max(maxX, section.x + halfPillW);
    minY = Math.min(minY, section.y - halfPillH);
    maxY = Math.max(maxY, section.y + halfPillH);
  }

  const zone =
    options?.silkscreenZone ??
    options?.layoutMetrics?.silkscreenZones?.find(entry => entry.topicId === topic.id);

  if (zone) {
    minX = Math.min(minX, zone.x);
    maxX = Math.max(maxX, zone.x + zone.width);
    minY = Math.min(minY, zone.y);
    maxY = Math.max(maxY, zone.y + zone.height);
  }

  return { minX, maxX, minY, maxY };
}

export { getTopicFocusBounds };
export type { FocusBounds, TopicFocusBoundsOptions };
