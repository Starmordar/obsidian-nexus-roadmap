import { PILL_COL_GAP, PILL_H, PILL_W } from '../config/layout-config.ts';
import { getSectionStats } from '../model/get-roadmap-stats.ts';
import { getWireRenderPriority } from '../model/resolve-graph-highlight.ts';
import type {
  Point2D,
  RoadmapSection,
  RoadmapTopic,
  SectionBusJunction,
  SectionTraceSegment,
  StatusKey,
} from '../model/roadmap-types.ts';
import { DEFAULT_THEME } from '../theme/theme-registry.ts';
import type { GraphTheme } from '../theme/theme-types.ts';

import { buildPcbTracePathPoints, formatCleanPolyline } from './build-pcb-trace.ts';

interface BuildTopicBusOptions {
  topic: RoadmapTopic;
  isVertical: boolean;
  groups: RoadmapSection[][];
  theme?: GraphTheme;
}

interface DownstreamStatus {
  color: string;
  statusKey: StatusKey;
  isReview: boolean;
  isOptional: boolean;
  dashed: boolean;
  sectionIds: string[];
}

interface ColumnBusMeta {
  colX: number;
  feederX: number;
  spineY: number;
}

/**
 * Generates corridor-routed spine-and-ribs PCB bus traces and junction nodes
 * connecting a topic hub to its grouped section pills without crossing pill interiors.
 */
function buildTopicBusTraces({
  topic,
  isVertical,
  groups,
  theme = DEFAULT_THEME,
}: BuildTopicBusOptions): { traces: SectionTraceSegment[]; junctions: SectionBusJunction[] } {
  if (groups.length === 0) return { traces: [], junctions: [] };

  const result = isVertical
    ? buildVerticalBusTraces(topic, groups, theme)
    : buildHorizontalBusTraces(topic, groups, theme);

  return {
    traces: result.traces.toSorted(
      (a, b) => getWireRenderPriority(a.statusKey) - getWireRenderPriority(b.statusKey),
    ),
    junctions: result.junctions.toSorted(
      (a, b) => getWireRenderPriority(a.statusKey) - getWireRenderPriority(b.statusKey),
    ),
  };
}

function buildVerticalBusTraces(
  topic: RoadmapTopic,
  groups: RoadmapSection[][],
  theme: GraphTheme,
): { traces: SectionTraceSegment[]; junctions: SectionBusJunction[] } {
  const traces: SectionTraceSegment[] = [];
  const junctions: SectionBusJunction[] = [];
  const dirY = Math.sign(Math.sin(topic.angle)) || -1;

  const orderedRows = groups
    .map(row => ({
      row,
      center:
        row.length === 1
          ? { x: row[0].x, y: row[0].y }
          : {
              x: Math.round((row[0].x + row[1].x) / 2),
              y: Math.round((row[0].y + row[1].y) / 2),
            },
    }))
    .toSorted((a, b) => dirY * (a.center.y - b.center.y));

  const sortedGroups = orderedRows.map(entry => entry.row);
  const rowCenters = orderedRows.map(entry => entry.center);

  const allStatus = summarizeDownstreamStatus(topic.sections, theme);
  const firstRow = sortedGroups[0];
  const firstCenter = rowCenters[0];
  const hubPos = { x: topic.x, y: topic.y };

  if (firstRow.length === 1) {
    const edgeY = firstCenter.y - dirY * (PILL_H / 2);
    const pts = buildPcbTracePathPoints(hubPos, { x: firstCenter.x, y: edgeY });
    traces.push(buildTraceSegment({ points: pts, status: allStatus, isSpine: true, width: allStatus.isReview ? 2.6 : 2.2 }));
  } else {
    const nearestRowY =
      dirY > 0
        ? Math.min(...firstRow.map(sec => sec.y))
        : Math.max(...firstRow.map(sec => sec.y));
    const entryY = nearestRowY - dirY * (PILL_H / 2 + 14);
    const leadPts = [
      ...buildPcbTracePathPoints(hubPos, { x: firstCenter.x, y: entryY }),
      firstCenter,
    ];
    traces.push(buildTraceSegment({ points: leadPts, status: allStatus, isSpine: true, width: allStatus.isReview ? 2.6 : 2.2 }));
  }

  for (let r = 0; r < sortedGroups.length; r++) {
    const row = sortedGroups[r];
    const center = rowCenters[r];
    const rowDownStatus = summarizeDownstreamStatus(sortedGroups.slice(r).flat(), theme);

    if (row.length === 2) {
      junctions.push({
        x: center.x,
        y: center.y,
        color: rowDownStatus.color,
        statusKey: rowDownStatus.statusKey,
        isReview: rowDownStatus.isReview,
        sectionIds: rowDownStatus.sectionIds,
      });

      const [leftSec, rightSec] = row[0].x <= row[1].x ? [row[0], row[1]] : [row[1], row[0]];
      const ribTargets: Array<[RoadmapSection, number]> = [
        [leftSec, leftSec.x + PILL_W / 2],
        [rightSec, rightSec.x - PILL_W / 2],
      ];

      for (const [sec, edgeX] of ribTargets) {
        const secStatus = summarizeDownstreamStatus([sec], theme);
        const ribPts =
          Math.abs(sec.y - center.y) < 1
            ? [center, { x: edgeX, y: sec.y }]
            : [center, { x: center.x, y: sec.y }, { x: edgeX, y: sec.y }];
        traces.push(buildTraceSegment({ points: ribPts, status: secStatus, isSpine: false, width: secStatus.isReview ? 2.3 : 1.85 }));
      }
    }

    if (r + 1 < sortedGroups.length) {
      const nextRow = sortedGroups[r + 1];
      const nextCenter = rowCenters[r + 1];
      const nextStatus = summarizeDownstreamStatus(sortedGroups.slice(r + 1).flat(), theme);
      const startY = row.length === 1 ? center.y + dirY * (PILL_H / 2) : center.y;
      const targetY = nextRow.length === 1 ? nextCenter.y - dirY * (PILL_H / 2) : nextCenter.y;
      const gapStartY = center.y + dirY * (PILL_H / 2);
      const gapEndY = nextCenter.y - dirY * (PILL_H / 2);
      const yMid = Math.round((gapStartY + gapEndY) / 2);
      const segPts = buildVerticalCorridorPath({
        from: { x: center.x, y: startY },
        to: { x: nextCenter.x, y: targetY },
        yMid,
      });
      traces.push(buildTraceSegment({ points: segPts, status: nextStatus, isSpine: true, width: nextStatus.isReview ? 2.6 : 2.15 }));
    }
  }

  return { traces, junctions };
}

function buildHorizontalBusTraces(
  topic: RoadmapTopic,
  groups: RoadmapSection[][],
  theme: GraphTheme,
): { traces: SectionTraceSegment[]; junctions: SectionBusJunction[] } {
  const traces: SectionTraceSegment[] = [];
  const junctions: SectionBusJunction[] = [];
  const dirX = Math.sign(Math.cos(topic.angle)) || 1;
  const orderedCols = groups
    .map(col => ({ col, meta: buildColumnBusMeta(col, dirX) }))
    .toSorted((a, b) => dirX * (a.meta.colX - b.meta.colX));
  const sortedGroups = orderedCols.map(entry => entry.col);
  const colMeta = orderedCols.map(entry => entry.meta);

  const allStatus = summarizeDownstreamStatus(topic.sections, theme);
  const firstMeta = colMeta[0];
  const leadPts = buildPcbTracePathPoints(
    { x: topic.x, y: topic.y },
    { x: firstMeta.feederX, y: firstMeta.spineY },
  );
  traces.push(buildTraceSegment({ points: leadPts, status: allStatus, isSpine: true, width: allStatus.isReview ? 2.6 : 2.2 }));

  for (let c = 0; c < sortedGroups.length; c++) {
    const col = sortedGroups[c];
    const meta = colMeta[c];
    const colDownStatus = summarizeDownstreamStatus(sortedGroups.slice(c).flat(), theme);

    junctions.push({
      x: meta.feederX,
      y: meta.spineY,
      color: colDownStatus.color,
      statusKey: colDownStatus.statusKey,
      isReview: colDownStatus.isReview,
      sectionIds: colDownStatus.sectionIds,
    });

    appendHorizontalColumnRibs({ traces, col, meta, dirX, theme });

    if (c + 1 < sortedGroups.length) {
      const nextMeta = colMeta[c + 1];
      const nextStatus = summarizeDownstreamStatus(sortedGroups.slice(c + 1).flat(), theme);
      const segPts = buildHorizontalCorridorPath(
        { x: meta.feederX, y: meta.spineY },
        { x: nextMeta.feederX, y: nextMeta.spineY },
      );
      traces.push(buildTraceSegment({ points: segPts, status: nextStatus, isSpine: true, width: nextStatus.isReview ? 2.6 : 2.15 }));
    }
  }

  return { traces, junctions };
}

function buildColumnBusMeta(col: RoadmapSection[], dirX: number): ColumnBusMeta {
  const colX = Math.round(col.reduce((sum, sec) => sum + sec.x, 0) / col.length);
  const nearestSecX =
    dirX > 0 ? Math.min(...col.map(sec => sec.x)) : Math.max(...col.map(sec => sec.x));
  const feederX = Math.round(nearestSecX - dirX * (PILL_W / 2 + PILL_COL_GAP / 2));

  if (col.length === 1) {
    return { colX, feederX, spineY: col[0].y };
  }

  const sortedByY = col.toSorted((a, b) => a.y - b.y);
  const midIdx = Math.ceil(sortedByY.length / 2);
  const spineY = Math.round((sortedByY[midIdx - 1].y + sortedByY[midIdx].y) / 2);

  return { colX, feederX, spineY };
}

function appendHorizontalColumnRibs({
  traces,
  col,
  meta,
  dirX,
  theme,
}: {
  traces: SectionTraceSegment[];
  col: RoadmapSection[];
  meta: ColumnBusMeta;
  dirX: number;
  theme: GraphTheme;
}): void {
  if (col.length === 1) {
    const only = col[0];
    const status = summarizeDownstreamStatus([only], theme);
    const edgeX = only.x - dirX * (PILL_W / 2);
    traces.push(
      buildTraceSegment({
        points: [
          { x: meta.feederX, y: meta.spineY },
          { x: edgeX, y: only.y },
        ],
        status,
        isSpine: false,
        width: status.isReview ? 2.3 : 1.85,
      }),
    );
    return;
  }

  const upper = col
    .filter(sec => sec.y < meta.spineY)
    .toSorted((a, b) => b.y - a.y);
  const lower = col
    .filter(sec => sec.y >= meta.spineY)
    .toSorted((a, b) => a.y - b.y);

  for (const branch of [upper, lower]) {
    let prevY = meta.spineY;
    for (let i = 0; i < branch.length; i++) {
      const sec = branch[i];
      const feederStatus = summarizeDownstreamStatus(branch.slice(i), theme);
      traces.push(
        buildTraceSegment({
          points: [
            { x: meta.feederX, y: prevY },
            { x: meta.feederX, y: sec.y },
          ],
          status: feederStatus,
          isSpine: false,
          width: feederStatus.isReview ? 2.3 : 1.9,
        }),
      );

      const secStatus = summarizeDownstreamStatus([sec], theme);
      const edgeX = sec.x - dirX * (PILL_W / 2);
      traces.push(
        buildTraceSegment({
          points: [
            { x: meta.feederX, y: sec.y },
            { x: edgeX, y: sec.y },
          ],
          status: secStatus,
          isSpine: false,
          width: secStatus.isReview ? 2.3 : 1.85,
        }),
      );

      prevY = sec.y;
    }
  }
}

function buildTraceSegment({
  points,
  status,
  isSpine,
  width,
}: {
  points: Point2D[];
  status: DownstreamStatus;
  isSpine: boolean;
  width: number;
}): SectionTraceSegment {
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

/**
 * Chamfered PCB corridor connector stepping vertically between two rows
 * through the open horizontal gap at `yMid` so wires never cross behind a pill.
 */
function buildVerticalCorridorPath({
  from,
  to,
  yMid,
}: {
  from: Point2D;
  to: Point2D;
  yMid: number;
}): Point2D[] {
  const dx = to.x - from.x;
  if (Math.abs(dx) < 1) return [from, to];

  const dirY = Math.sign(to.y - from.y) || 1;
  const dirX = Math.sign(dx);
  const c = Math.max(
    0,
    Math.min(7, Math.abs(yMid - from.y) - 1, Math.abs(to.y - yMid) - 1, Math.abs(dx) / 2),
  );

  return [
    from,
    { x: from.x, y: yMid - dirY * c },
    { x: from.x + dirX * c, y: yMid },
    { x: to.x - dirX * c, y: yMid },
    { x: to.x, y: yMid + dirY * c },
    to,
  ];
}

/**
 * Chamfered PCB corridor connector running horizontally through a column's open
 * center channel and stepping vertically inside the next column's feeder corridor.
 */
function buildHorizontalCorridorPath(from: Point2D, to: Point2D): Point2D[] {
  const dy = to.y - from.y;
  if (Math.abs(dy) < 1) return [from, to];

  const dirX = Math.sign(to.x - from.x) || 1;
  const dirY = Math.sign(dy);
  const c = Math.max(0, Math.min(8, Math.abs(to.x - from.x) / 3, Math.abs(dy) / 2));

  return [
    from,
    { x: to.x - dirX * c, y: from.y },
    { x: to.x, y: from.y + dirY * c },
    to,
  ];
}

function summarizeDownstreamStatus(
  sections: RoadmapSection[],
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

export { buildTopicBusTraces };
export type { BuildTopicBusOptions };
