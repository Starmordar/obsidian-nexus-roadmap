import type { SectionBusJunction, SectionTraceSegment } from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';
import {
  COL_STEP,
  COMB_GUTTER_W,
  HUB_CENTER_OFFSET_Y,
  HUB_W,
  MICRO_CHAMFER,
  MULTI_COL_RAIL_OFFSET_Y,
} from '../floorplan/constants.ts';
import type { ChipletMeasurement } from '../floorplan/types.ts';

import {
  buildBusJunction,
  buildBusTrace,
  groupByColumn,
  sortBusGeometry,
  summarizeDownstreamStatus,
} from './chiplet-bus-helpers.ts';
import type { PlacedPillEntry } from './chiplet-bus-helpers.ts';

interface RouteChipletBusOptions {
  placed: readonly PlacedPillEntry[];
  measure: ChipletMeasurement;
  ox: number;
  oy: number;
  theme: GraphTheme;
}

/**
 * Routes a 100% planar internal Comb-Bus from Hub right edge (`ox + HUB_W`) through
 * dedicated `28 px` inter-column gutters (and a `y = oy + 28` Top Feeder Rail when
 * `cols >= 2`) into every pill's left-center edge.
 */
function routeChipletCombBus({
  placed,
  measure,
  ox,
  oy,
  theme,
}: RouteChipletBusOptions): { traces: SectionTraceSegment[]; junctions: SectionBusJunction[] } {
  const traces: SectionTraceSegment[] = [];
  const junctions: SectionBusJunction[] = [];
  const hubRightX = ox + HUB_W;

  if (placed.length === 1) {
    const only = placed[0];
    const status = summarizeDownstreamStatus([only.section], theme);
    traces.push(
      buildBusTrace(
        [{ x: hubRightX, y: only.centerY }, { x: only.leftX, y: only.centerY }],
        status,
        true,
        status.isReview ? 2.5 : 2.1,
      ),
    );
    return { traces, junctions };
  }

  const byCol = groupByColumn(placed);
  const activeCols = [...byCol.keys()].toSorted((a, b) => a - b);

  if (!measure.hasTopFeeder) {
    const colItems = byCol.get(0) ?? [];
    const spineX = ox + HUB_W + COMB_GUTTER_W / 2;
    const entryY = placed.length === 2 ? oy + HUB_CENTER_OFFSET_Y : colItems[0].centerY;
    const allStatus = summarizeDownstreamStatus(colItems.map(entry => entry.section), theme);

    traces.push(buildBusTrace([{ x: hubRightX, y: entryY }, { x: spineX, y: entryY }], allStatus, true, allStatus.isReview ? 2.6 : 2.2));
    junctions.push(buildBusJunction(spineX, entryY, allStatus));
    appendColumnSpine({ traces, junctions, spineX, originY: entryY, items: colItems, theme });
    return sortBusGeometry(traces, junctions);
  }

  const railY = oy + MULTI_COL_RAIL_OFFSET_Y;
  let prevX = hubRightX;

  for (let idx = 0; idx < activeCols.length; idx++) {
    const colIdx = activeCols[idx];
    const spineX = ox + HUB_W + COMB_GUTTER_W / 2 + colIdx * COL_STEP;
    const downstream = activeCols.slice(idx).flatMap(c => (byCol.get(c) ?? []).map(e => e.section));
    const railStatus = summarizeDownstreamStatus(downstream, theme);

    traces.push(buildBusTrace([{ x: prevX, y: railY }, { x: spineX, y: railY }], railStatus, true, railStatus.isReview ? 2.6 : 2.2));
    junctions.push(buildBusJunction(spineX, railY, railStatus));
    appendColumnSpine({ traces, junctions, spineX, originY: railY, items: byCol.get(colIdx) ?? [], theme });
    prevX = spineX;
  }

  return sortBusGeometry(traces, junctions);
}

function appendColumnSpine({
  traces,
  junctions,
  spineX,
  originY,
  items,
  theme,
}: {
  traces: SectionTraceSegment[];
  junctions: SectionBusJunction[];
  spineX: number;
  originY: number;
  items: readonly PlacedPillEntry[];
  theme: GraphTheme;
}): void {
  const upItems = items.filter(e => e.centerY < originY - 0.5).toSorted((a, b) => b.centerY - a.centerY);
  const downItems = items.filter(e => e.centerY >= originY - 0.5).toSorted((a, b) => a.centerY - b.centerY);

  for (const branch of [upItems, downItems]) {
    let prevY = originY;
    for (let i = 0; i < branch.length; i++) {
      const entry = branch[i];
      const downStatus = summarizeDownstreamStatus(branch.slice(i).map(item => item.section), theme);
      const secStatus = summarizeDownstreamStatus([entry.section], theme);
      const isLast = i === branch.length - 1;
      const dy = entry.centerY - prevY;
      const chamfer = Math.min(MICRO_CHAMFER, Math.abs(dy) / 2, (entry.leftX - spineX) / 2);

      if (Math.abs(dy) > 0.5) {
        const stopY = isLast && chamfer >= 2 ? entry.centerY - Math.sign(dy) * chamfer : entry.centerY;
        traces.push(buildBusTrace([{ x: spineX, y: prevY }, { x: spineX, y: stopY }], downStatus, true, downStatus.isReview ? 2.6 : 2.15));
      }

      if (isLast && Math.abs(dy) > 0.5 && chamfer >= 2) {
        const cornerY = entry.centerY - Math.sign(dy) * chamfer;
        traces.push(buildBusTrace([{ x: spineX, y: cornerY }, { x: spineX + chamfer, y: entry.centerY }, { x: entry.leftX, y: entry.centerY }], secStatus, false, secStatus.isReview ? 2.3 : 1.85));
      } else {
        junctions.push(buildBusJunction(spineX, entry.centerY, downStatus));
        traces.push(buildBusTrace([{ x: spineX, y: entry.centerY }, { x: entry.leftX, y: entry.centerY }], secStatus, false, secStatus.isReview ? 2.3 : 1.85));
      }
      prevY = entry.centerY;
    }
  }
}

export { routeChipletCombBus };
export type { RouteChipletBusOptions };
