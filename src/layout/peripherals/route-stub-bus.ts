import type { LayoutTrunkTrace, Point2D, RoadmapTopic } from '../../model/roadmap-types.ts';
import {
  CORE_RADIUS,
  HUB_CENTER_OFFSET_Y,
  HUB_TOTAL_H,
  MITER_SIZE,
  STUB_ROW_GAP_Y,
} from '../floorplan/constants.ts';
import { applyCornerChamfers } from '../trunks/trunk-geometry.ts';

interface BuildExpansionBusOptions {
  placedRows: readonly RoadmapTopic[][];
  corePos: Point2D;
  bankStartY: number;
  bankLeftX: number;
  stubColor: string;
  stubIds: string[];
}

function buildExpansionBusTraces({
  placedRows,
  corePos,
  bankStartY,
  bankLeftX,
  stubColor,
  stubIds,
}: BuildExpansionBusOptions): LayoutTrunkTrace[] {
  const traces: LayoutTrunkTrace[] = [];
  const mainBusY = bankStartY - 22;

  const spinePoints: Point2D[] =
    Math.abs(corePos.x) < 1
      ? [{ x: 0, y: corePos.y + CORE_RADIUS }, { x: 0, y: mainBusY }]
      : applyCornerChamfers(
          [
            { x: corePos.x, y: corePos.y + CORE_RADIUS },
            { x: corePos.x, y: mainBusY - 12 },
            { x: 0, y: mainBusY - 12 },
            { x: 0, y: mainBusY },
          ],
          MITER_SIZE,
        );

  traces.push(makeStubTrace('trunk-expansion-spine', spinePoints, stubColor, 1.8, stubIds));

  const firstRow = placedRows[0];
  const sideFeedX = Math.round(bankLeftX - 24);
  const railLeftX = placedRows.length > 1 ? sideFeedX : Math.min(0, firstRow[0].x);
  const railRightX = Math.max(0, firstRow[firstRow.length - 1].x);

  if (railRightX - railLeftX > 1) {
    traces.push(
      makeStubTrace(
        'trunk-expansion-rail-0',
        [{ x: railLeftX, y: mainBusY }, { x: railRightX, y: mainBusY }],
        stubColor,
        1.5,
        stubIds,
      ),
    );
  }

  for (const stub of firstRow) {
    traces.push(makeStubDrop(stub, mainBusY, stubColor));
  }

  if (placedRows.length > 1) {
    appendSecondaryRowBuses({ traces, placedRows, bankStartY, mainBusY, sideFeedX, stubColor, stubIds });
  }

  return traces;
}

function appendSecondaryRowBuses({
  traces,
  placedRows,
  bankStartY,
  mainBusY,
  sideFeedX,
  stubColor,
  stubIds,
}: {
  traces: LayoutTrunkTrace[];
  placedRows: readonly RoadmapTopic[][];
  bankStartY: number;
  mainBusY: number;
  sideFeedX: number;
  stubColor: string;
  stubIds: string[];
}): void {
  const rowStride = HUB_TOTAL_H + STUB_ROW_GAP_Y;
  const lastRowRailY = bankStartY + (placedRows.length - 1) * rowStride - 18;
  traces.push(
    makeStubTrace(
      'trunk-expansion-side-feeder',
      [{ x: sideFeedX, y: mainBusY }, { x: sideFeedX, y: lastRowRailY }],
      stubColor,
      1.5,
      stubIds,
    ),
  );

  for (let r = 1; r < placedRows.length; r++) {
    const rowTopics = placedRows[r];
    const rowRailY = bankStartY + r * rowStride - 18;

    traces.push(
      makeStubTrace(
        `trunk-expansion-rail-${r}`,
        [{ x: sideFeedX, y: rowRailY }, { x: rowTopics[rowTopics.length - 1].x, y: rowRailY }],
        stubColor,
        1.5,
        rowTopics.map(stub => stub.id),
      ),
    );

    for (const stub of rowTopics) traces.push(makeStubDrop(stub, rowRailY, stubColor));
  }
}

function makeStubDrop(stub: RoadmapTopic, railY: number, stubColor: string): LayoutTrunkTrace {
  return makeStubTrace(
    `trunk-stub-${stub.id}`,
    [{ x: stub.x, y: railY }, { x: stub.x, y: stub.y - HUB_CENTER_OFFSET_Y + 10 }],
    stubColor,
    1.4,
    [stub.id],
  );
}

function makeStubTrace(
  id: string,
  points: Point2D[],
  color: string,
  width: number,
  topicIds: string[],
): LayoutTrunkTrace {
  return { id, points, color, statusKey: 'unmapped', isReview: false, dashed: true, style: 'single', width, topicIds };
}

export { buildExpansionBusTraces };
export type { BuildExpansionBusOptions };
