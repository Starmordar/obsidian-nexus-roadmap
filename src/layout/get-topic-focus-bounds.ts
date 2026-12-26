import { PILL_H, PILL_W, TOPIC_HUB_H, TOPIC_HUB_W } from '../config/layout-config.ts';
import type { RoadmapTopic } from '../model/roadmap-types.ts';

interface FocusBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/**
 * Computes the world-space bounding box covering a domain hub and all of its
 * currently visible section pills so camera focus frames the whole branch.
 */
function getTopicFocusBounds(topic: RoadmapTopic, isCollapsed: boolean): FocusBounds {
  const halfHubW = TOPIC_HUB_W / 2;
  const halfHubH = TOPIC_HUB_H / 2;
  let minX = topic.x - halfHubW;
  let maxX = topic.x + halfHubW;
  let minY = topic.y - halfHubH;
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

  return { minX, maxX, minY, maxY };
}

export { getTopicFocusBounds };
export type { FocusBounds };
