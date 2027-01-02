import type {
  LayoutSilkscreenZone,
  LayoutTrunkTrace,
  Point2D,
  RoadmapTopic,
} from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';
import {
  CORE_RADIUS,
  HUB_CENTER_OFFSET_X,
  HUB_CENTER_OFFSET_Y,
  HUB_TOTAL_H,
  HUB_W,
  SILKSCREEN_PAD,
  STUB_BANK_GAP_Y,
  STUB_GAP_X,
  STUB_ROW_GAP_Y,
} from '../floorplan/constants.ts';
import type { FloorplanBounds } from '../floorplan/types.ts';

import { buildExpansionBusTraces } from './route-stub-bus.ts';

interface PlaceStubBankOptions {
  bankStubs: RoadmapTopic[];
  corePos: Point2D;
  boardBounds: FloorplanBounds;
  theme: GraphTheme;
}

interface StubBankResult {
  silkscreenZone: LayoutSilkscreenZone | null;
  trunkTraces: LayoutTrunkTrace[];
}

/**
 * Places unmapped Stub domains in a centered South Expansion Bank below the Motherboard
 * and wires them with a centered `x = 0` dashed-slate Expansion Bus (zero crossings with
 * South motherboard shelves because SE/SW bundles keep `|x| >= 14`).
 */
function placeStubExpansionBank({
  bankStubs,
  corePos,
  boardBounds,
  theme,
}: PlaceStubBankOptions): StubBankResult {
  if (bankStubs.length === 0) {
    return { silkscreenZone: null, trunkTraces: [] };
  }

  const boardW = Math.max(640, boardBounds.maxX - boardBounds.minX);
  const cols = Math.max(
    1,
    Math.min(bankStubs.length, Math.floor((boardW + STUB_GAP_X) / (HUB_W + STUB_GAP_X))),
  );
  const rows = Math.ceil(bankStubs.length / cols);
  const bankStartY = Math.round(
    Math.max(boardBounds.maxY + STUB_BANK_GAP_Y, corePos.y + CORE_RADIUS + 64),
  );

  const placedRows: RoadmapTopic[][] = [];
  let minStubX = Number.POSITIVE_INFINITY;
  let maxStubX = Number.NEGATIVE_INFINITY;
  let maxStubBottomY = bankStartY;

  for (let r = 0; r < rows; r++) {
    const rowTopics = bankStubs.slice(r * cols, (r + 1) * cols);
    const rowWidth = rowTopics.length * HUB_W + (rowTopics.length - 1) * STUB_GAP_X;
    const rowLeftX = Math.round(-rowWidth / 2);
    const rowTopY = bankStartY + r * (HUB_TOTAL_H + STUB_ROW_GAP_Y);

    for (let c = 0; c < rowTopics.length; c++) {
      const stub = rowTopics[c];
      const originX = rowLeftX + c * (HUB_W + STUB_GAP_X);
      const hubX = originX + HUB_CENTER_OFFSET_X;
      const hubY = rowTopY + HUB_CENTER_OFFSET_Y;

      stub.x = hubX;
      stub.y = hubY;
      stub.scale = 1;
      stub.angle = Math.atan2(hubY - corePos.y, hubX - corePos.x);
      stub.radius = Math.round(Math.hypot(hubX - corePos.x, hubY - corePos.y));
      stub.busTraces = [];
      stub.busJunctions = [];

      if (originX < minStubX) minStubX = originX;
      if (originX + HUB_W > maxStubX) maxStubX = originX + HUB_W;
    }

    if (rowTopY + HUB_TOTAL_H > maxStubBottomY) maxStubBottomY = rowTopY + HUB_TOTAL_H;
    placedRows.push(rowTopics);
  }

  const stubTheme = theme.palette.getStatusTheme({ done: 0, total: 0, isTopicHub: true });
  const stubIds = bankStubs.map(stub => stub.id);
  const trunkTraces = buildExpansionBusTraces({
    placedRows,
    corePos,
    bankStartY,
    bankLeftX: minStubX,
    stubColor: stubTheme.trace,
    stubIds,
  });

  const pad = SILKSCREEN_PAD + 4;
  const silkscreenZone: LayoutSilkscreenZone = {
    id: 'zone-expansion-stubs',
    label: 'EXPANSION // UNMAPPED',
    x: Math.round(minStubX - pad),
    y: Math.round(bankStartY - pad),
    width: Math.round(maxStubX - minStubX + pad * 2),
    height: Math.round(maxStubBottomY - bankStartY + pad * 2),
    color: stubTheme.border,
    dashed: true,
  };

  return { silkscreenZone, trunkTraces };
}

export { placeStubExpansionBank };
export type { PlaceStubBankOptions, StubBankResult };
