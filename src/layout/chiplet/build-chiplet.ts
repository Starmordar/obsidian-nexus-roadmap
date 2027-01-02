import { getTopicStats } from '../../model/get-roadmap-stats.ts';
import type {
  LayoutSilkscreenZone,
  Point2D,
  RoadmapSection,
  RoadmapTopic,
} from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';
import {
  CHIPLET_TARGET_ASPECT,
  COL_STEP,
  COMB_GUTTER_W,
  HUB_CENTER_OFFSET_X,
  HUB_CENTER_OFFSET_Y,
  HUB_TAB_H,
  HUB_W,
  MULTI_COL_PILL_START_Y,
  PILL_H,
  PILL_W,
  ROW_STEP,
  SILKSCREEN_PAD,
} from '../floorplan/constants.ts';
import type { ChipletMeasurement } from '../floorplan/types.ts';

import type { PlacedPillEntry } from './chiplet-bus-helpers.ts';
import { measureChiplet } from './measure-chiplet.ts';
import { routeChipletCombBus } from './route-chiplet-bus.ts';

interface RealizeChipletOptions {
  topic: RoadmapTopic;
  originX: number;
  originY: number;
  isCollapsed: boolean;
  maxCols: number;
  targetAspect?: number;
  corePos: Point2D;
  theme: GraphTheme;
  moduleSerial: string;
}

/**
 * Places a Domain Hub and its visible ordered Section Pills inside a local PCB Chiplet,
 * generates 100% planar internal Comb-Bus traces & junctions, and emits a silkscreen
 * framing zone (`MOD-01`, ...) when expanded.
 */
function realizeChiplet({
  topic,
  originX,
  originY,
  isCollapsed,
  maxCols,
  targetAspect = CHIPLET_TARGET_ASPECT,
  corePos,
  theme,
  moduleSerial,
}: RealizeChipletOptions): LayoutSilkscreenZone | null {
  const ox = Math.round(originX);
  const oy = Math.round(originY);
  const hubX = ox + HUB_CENTER_OFFSET_X;
  const hubY = oy + HUB_CENTER_OFFSET_Y;

  topic.x = hubX;
  topic.y = hubY;
  topic.scale = 1;
  topic.angle = Math.atan2(hubY - corePos.y, hubX - corePos.x);
  topic.radius = Math.round(Math.hypot(hubX - corePos.x, hubY - corePos.y));

  if (isCollapsed || topic.sections.length === 0) {
    for (const sec of topic.sections) {
      sec.x = hubX;
      sec.y = hubY;
    }
    topic.busTraces = [];
    topic.busJunctions = [];
    return null;
  }

  const measure = measureChiplet({
    pillCount: topic.sections.length,
    maxCols,
    targetAspect,
  });
  const placed = placeChipletPills({ sections: topic.sections, measure, ox, oy });
  const { traces, junctions } = routeChipletCombBus({ placed, measure, ox, oy, theme });

  topic.busTraces = traces;
  topic.busJunctions = junctions;

  const stats = getTopicStats(topic);
  const hasReview = stats.reviewCount > 0;
  const statusTheme = theme.palette.getStatusTheme({
    done: stats.totalDone,
    total: stats.totalItems,
    needsReview: hasReview,
    isTopicHub: true,
  });

  return {
    id: `zone-${topic.id}`,
    topicId: topic.id,
    label: `${moduleSerial} // ${topic.shortLabel}`,
    x: ox - SILKSCREEN_PAD,
    y: oy - SILKSCREEN_PAD,
    width: measure.width + SILKSCREEN_PAD * 2,
    height: measure.height + SILKSCREEN_PAD * 2,
    color: hasReview ? statusTheme.border : theme.palette.canvas.guideRing,
    dashed: false,
  };
}

function placeChipletPills({
  sections,
  measure,
  ox,
  oy,
}: {
  sections: readonly RoadmapSection[];
  measure: ChipletMeasurement;
  ox: number;
  oy: number;
}): PlacedPillEntry[] {
  const m = sections.length;
  const placed: PlacedPillEntry[] = [];

  for (let i = 0; i < m; i++) {
    const section = sections[i];
    const col = Math.floor(i / measure.rows);
    const row = i % measure.rows;
    const leftX = ox + HUB_W + COMB_GUTTER_W + col * COL_STEP;
    const topY = computePillTopY({ m, cols: measure.cols, row, oy });
    const centerY = topY + PILL_H / 2;

    section.x = leftX + PILL_W / 2;
    section.y = centerY;
    placed.push({ section, col, row, leftX, centerY });
  }

  return placed;
}

function computePillTopY({ m, cols, row, oy }: { m: number; cols: number; row: number; oy: number }): number {
  if (m === 1) return oy + HUB_TAB_H + 40;
  if (m === 2) return oy + HUB_TAB_H + (row === 0 ? 6 : 74);
  if (cols === 1) return oy + HUB_TAB_H + row * ROW_STEP;

  return oy + MULTI_COL_PILL_START_Y + row * ROW_STEP;
}

export { realizeChiplet };
export type { RealizeChipletOptions };
