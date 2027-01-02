import { getTopicStats } from '../../model/get-roadmap-stats.ts';
import { getWireRenderPriority } from '../../model/resolve-graph-highlight.ts';
import type {
  LayoutTrunkTrace,
  RoadmapTopic,
  StatusKey,
} from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';
import type { PlacedModule } from '../floorplan/types.ts';

interface TopicWireVisual {
  color: string;
  statusKey: StatusKey;
  isReview: boolean;
  dashed: boolean;
}

function resolveTopicVisual(topic: RoadmapTopic, theme: GraphTheme): TopicWireVisual {
  const stats = getTopicStats(topic);
  const hasReview = stats.reviewCount > 0;
  const statusTheme = theme.palette.getStatusTheme({
    done: stats.totalDone,
    total: stats.totalItems,
    needsReview: hasReview,
    isTopicHub: true,
  });

  return {
    color: statusTheme.trace,
    statusKey: statusTheme.key,
    isReview: hasReview,
    dashed: statusTheme.dashed,
  };
}

/**
 * Mode B shelf trunk color priority:
 * REV Yellow > In Progress Cyan > Completed Emerald > Not Started Slate > Unmapped.
 */
function summarizeShelfVisual(
  modules: readonly PlacedModule[],
  theme: GraphTheme,
): TopicWireVisual {
  let best: TopicWireVisual | null = null;
  let bestScore = -1;

  for (const mod of modules) {
    const candidate = resolveTopicVisual(mod.topic, theme);
    const score = getShelfPriorityScore(candidate.statusKey);
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }

  if (best) return best;

  const fallback = theme.palette.getStatusTheme({ done: 0, total: 0, isTopicHub: true });
  return {
    color: fallback.trace,
    statusKey: fallback.key,
    isReview: false,
    dashed: fallback.dashed,
  };
}

function getShelfPriorityScore(statusKey: StatusKey): number {
  if (statusKey === 'review') return 4;
  if (statusKey === 'in_progress') return 3;
  if (statusKey === 'completed') return 2;
  if (statusKey === 'not_started') return 1;

  return 0;
}

function sortTrunksByPriority(traces: readonly LayoutTrunkTrace[]): LayoutTrunkTrace[] {
  return traces.toSorted(
    (a, b) => getWireRenderPriority(a.statusKey) - getWireRenderPriority(b.statusKey),
  );
}

export { resolveTopicVisual, sortTrunksByPriority, summarizeShelfVisual };
export type { TopicWireVisual };
