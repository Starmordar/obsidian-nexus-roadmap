import type {
  ComputedLayoutMetrics,
  LayoutBounds,
  Point2D,
  RoadmapTopic,
} from '../../model/roadmap-types.ts';
import { CENTER_HUB_RADIUS } from '../../config/layout-config.ts';

function computeRadialSummary(
  topics: readonly RoadmapTopic[],
  corePos: Point2D,
  bounds: LayoutBounds,
): Pick<
  ComputedLayoutMetrics,
  'topicRingR' | 'topicMinR' | 'topicMaxR' | 'secGuideR' | 'outerOrbitR' | 'completedRimR' | 'maxRadius'
> {
  const radii = topics.map(topic => Math.round(Math.hypot(topic.x - corePos.x, topic.y - corePos.y)));
  const topicMinR = radii.length > 0 ? Math.min(...radii) : CENTER_HUB_RADIUS;
  const topicMaxR = radii.length > 0 ? Math.max(...radii) : CENTER_HUB_RADIUS;
  const topicRingR =
    radii.length > 0 ? Math.round(radii.reduce((sum, r) => sum + r, 0) / radii.length) : CENTER_HUB_RADIUS;

  const maxCornerR = Math.ceil(
    Math.hypot(
      Math.max(Math.abs(bounds.minX), Math.abs(bounds.maxX)),
      Math.max(Math.abs(bounds.minY), Math.abs(bounds.maxY)),
    ),
  );
  const maxRadius = Math.max(240, maxCornerR);
  const outerOrbitR = Math.max(topicMaxR + 120, Math.round(maxRadius * 0.92));

  return {
    topicRingR,
    topicMinR,
    topicMaxR,
    secGuideR: Math.round((topicMinR + topicMaxR) / 2),
    outerOrbitR,
    completedRimR: outerOrbitR,
    maxRadius,
  };
}

export { computeRadialSummary };
