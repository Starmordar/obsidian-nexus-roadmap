import { getSectionStats } from '../../model/get-roadmap-stats.ts';
import { getWireRenderPriority } from '../../model/resolve-graph-highlight.ts';
import type {
  Point2D,
  RoadmapSection,
  SectionBusJunction,
  SectionTraceSegment,
  StatusKey,
} from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';
import { formatCleanPolyline } from '../geometry/build-pcb-trace.ts';

interface PlacedPillEntry {
  section: RoadmapSection;
  col: number;
  row: number;
  leftX: number;
  centerY: number;
}

interface DownstreamStatus {
  color: string;
  statusKey: StatusKey;
  isReview: boolean;
  isOptional: boolean;
  dashed: boolean;
  sectionIds: string[];
}

function groupByColumn(placed: readonly PlacedPillEntry[]): Map<number, PlacedPillEntry[]> {
  const byCol = new Map<number, PlacedPillEntry[]>();
  for (const entry of placed) {
    const list = byCol.get(entry.col) ?? [];
    list.push(entry);
    byCol.set(entry.col, list);
  }

  return byCol;
}

function sortBusGeometry(
  traces: SectionTraceSegment[],
  junctions: SectionBusJunction[],
): { traces: SectionTraceSegment[]; junctions: SectionBusJunction[] } {
  return {
    traces: traces.toSorted(
      (a, b) => getWireRenderPriority(a.statusKey) - getWireRenderPriority(b.statusKey),
    ),
    junctions: junctions.toSorted(
      (a, b) => getWireRenderPriority(a.statusKey) - getWireRenderPriority(b.statusKey),
    ),
  };
}

function buildBusTrace(
  points: Point2D[],
  status: DownstreamStatus,
  isSpine: boolean,
  width: number,
): SectionTraceSegment {
  return {
    points: formatCleanPolyline(points),
    color: status.color,
    width,
    dashed: status.dashed,
    statusKey: status.statusKey,
    isReview: status.isReview,
    isOptional: status.isOptional,
    isSpine,
    sectionIds: status.sectionIds,
  };
}

function buildBusJunction(x: number, y: number, status: DownstreamStatus): SectionBusJunction {
  return {
    x: Math.round(x),
    y: Math.round(y),
    color: status.color,
    statusKey: status.statusKey,
    isReview: status.isReview,
    sectionIds: status.sectionIds,
  };
}

function summarizeDownstreamStatus(
  sections: readonly RoadmapSection[],
  theme: GraphTheme,
): DownstreamStatus {
  let done = 0;
  let total = 0;
  let hasReview = false;
  let allOptional = sections.length > 0;
  const sectionIds: string[] = [];

  for (const section of sections) {
    const stats = getSectionStats(section);
    done += stats.done;
    total += stats.total;
    if (section.needsReview) hasReview = true;
    if (section.priority !== 'nice_to_have') allOptional = false;
    sectionIds.push(section.id);
  }

  const statusTheme = theme.palette.getStatusTheme({
    done,
    total,
    needsReview: hasReview,
    isNice: allOptional,
  });

  return {
    color: statusTheme.trace,
    statusKey: statusTheme.key,
    isReview: hasReview,
    isOptional: allOptional,
    dashed: statusTheme.dashed || (allOptional && !hasReview),
    sectionIds,
  };
}

export {
  buildBusJunction,
  buildBusTrace,
  groupByColumn,
  sortBusGeometry,
  summarizeDownstreamStatus,
};
export type { DownstreamStatus, PlacedPillEntry };
