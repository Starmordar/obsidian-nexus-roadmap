import { Container, Graphics } from 'pixi.js';

import { getWireRenderPriority } from '../../model/resolve-graph-highlight.ts';
import type { GraphHighlightMode } from '../../model/resolve-graph-highlight.ts';
import type { LayoutDistributionVia, StatusKey } from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';
import { parseHexColor } from '../draw/parse-graph-geometry.ts';
import type { DistributionViaVisual } from '../scene/scene-types.ts';

interface BuildDistributionViasOptions {
  vias?: LayoutDistributionVia[];
  highlightMode: GraphHighlightMode;
  reviewTopicIds: ReadonlySet<string>;
  theme: GraphTheme;
}

interface ResolveGroupWireOpacityOptions {
  mode: GraphHighlightMode;
  topicIds: readonly string[];
  isReview: boolean;
  statusKey: StatusKey;
  reviewTopicIds: ReadonlySet<string>;
  hoveredTopicId: string | null;
}

function buildDistributionVias({
  vias,
  highlightMode,
  reviewTopicIds,
  theme,
}: BuildDistributionViasOptions): {
  visuals: DistributionViaVisual[];
  entries: Array<{ priority: number; container: Container }>;
} {
  const visuals: DistributionViaVisual[] = [];
  const entries: Array<{ priority: number; container: Container }> = [];
  if (!vias || vias.length === 0) return { visuals, entries };

  const fillColor = parseHexColor(theme.palette.canvas.junctionFill);
  const drillColor = parseHexColor(theme.palette.canvas.traceBacking);

  for (const via of vias) {
    const viaColor = parseHexColor(via.color);
    const outerOct = buildOctagonVertices(via.x, via.y, 7.2);
    const glowOct = buildOctagonVertices(via.x, via.y, 10.6);

    const g = new Graphics({ eventMode: 'none' })
      .poly(glowOct, true)
      .fill({ color: viaColor, alpha: via.isReview ? 0.32 : 0.18 })
      .poly(outerOct, true)
      .fill({ color: fillColor })
      .stroke({ color: viaColor, width: 2.1, alpha: 0.96 })
      .circle(via.x, via.y, 2.7)
      .fill({ color: drillColor })
      .stroke({ color: viaColor, width: 0.9, alpha: 0.65 });

    const alpha = resolveTopicGroupOpacity({
      mode: highlightMode,
      topicIds: via.topicIds,
      isReview: via.isReview,
      statusKey: via.statusKey,
      reviewTopicIds,
      hoveredTopicId: null,
    });
    const container = new Container({
      alpha,
      eventMode: 'none',
      interactiveChildren: false,
      children: [g],
    });

    visuals.push({ container, via });
    entries.push({ priority: getWireRenderPriority(via.statusKey), container });
  }

  return { visuals, entries };
}

function resolveTopicGroupOpacity({
  mode,
  topicIds,
  isReview,
  statusKey,
  reviewTopicIds,
  hoveredTopicId,
}: ResolveGroupWireOpacityOptions): number {
  const matchesReview = isReview || topicIds.some(id => reviewTopicIds.has(id));

  if (mode.kind === 'review') return matchesReview ? 0.95 : 0.1;
  if (mode.kind === 'outer-orbit') return 0.16;
  if (mode.kind === 'topic') return topicIds.includes(mode.topicId) ? 0.98 : 0.1;
  if (mode.kind === 'quest') {
    return mode.relatedTopicId && topicIds.includes(mode.relatedTopicId) ? 0.78 : 0.1;
  }

  if (hoveredTopicId) return topicIds.includes(hoveredTopicId) ? 1.0 : 0.32;
  if (matchesReview) return 0.95;
  if (statusKey === 'completed' || statusKey === 'in_progress') return 0.85;
  return 0.68;
}

function buildOctagonVertices(cx: number, cy: number, radius: number): number[] {
  const verts: number[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4 + Math.PI / 8;
    verts.push(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
  }
  return verts;
}

export { buildDistributionVias, resolveTopicGroupOpacity };
export type { BuildDistributionViasOptions, ResolveGroupWireOpacityOptions };
