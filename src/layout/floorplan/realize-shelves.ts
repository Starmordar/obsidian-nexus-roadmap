import { CORE_RADIUS, SHELF_GAP_Y, TRACE_PITCH } from './constants.ts';
import { measureRealizedItems, placeShelfModulesX } from './realize-helpers.ts';
import type { PlacedShelf, PlannedShelfAssignment, WingSide } from './types.ts';

interface RealizeWingShelvesOptions {
  planned: readonly PlannedShelfAssignment[];
  wing: WingSide;
  spineHalfW: number;
  collapsedTopics: ReadonlySet<string>;
  maxCols: number;
}

/**
 * Phase 2 collapse-aware elastic compaction for bilateral shelves (`QUAD_DIE` / `BACKPLANE`).
 * Keeps every domain in its exact Phase-1 `(wing, halfPlane, shelfIndex, slotIndex)` slot.
 */
function realizeWingShelves({
  planned,
  wing,
  spineHalfW,
  collapsedTopics,
  maxCols,
}: RealizeWingShelvesOptions): PlacedShelf[] {
  const northPlanned = planned
    .filter(s => s.halfPlane === 'north')
    .toSorted((a, b) => a.shelfIndex - b.shelfIndex);
  const southPlanned = planned
    .filter(s => s.halfPlane === 'south')
    .toSorted((a, b) => a.shelfIndex - b.shelfIndex);

  const realized: PlacedShelf[] = [];
  let north0Bottom = 0;
  let northCursorY = 0;

  for (let i = 0; i < northPlanned.length; i++) {
    const shelf = northPlanned[i];
    const measured = measureRealizedItems(shelf.items, collapsedTopics, maxCols);
    const shelfHeight = Math.max(...measured.map(entry => entry.measure.height));
    const busHeight = 28 + Math.max(0, measured.length - 1) * TRACE_PITCH;

    const bottomY = i === 0 ? Math.min(44, shelfHeight - 108) : northCursorY;
    if (i === 0) north0Bottom = bottomY;

    const hubTopY = bottomY - shelfHeight;
    const corridorTopY = hubTopY - busHeight;
    northCursorY = corridorTopY - SHELF_GAP_Y;

    realized.push({
      wing,
      halfPlane: 'north',
      shelfIndex: shelf.shelfIndex,
      hubTopY,
      corridorTopY,
      busHeight,
      shelfHeight,
      modules: placeShelfModulesX({
        measured,
        wing,
        halfPlane: 'north',
        shelfIndex: shelf.shelfIndex,
        hubTopY,
        spineHalfW,
      }),
    });
  }

  let southCursorY = Math.max(CORE_RADIUS + 18, north0Bottom + SHELF_GAP_Y);

  for (const shelf of southPlanned) {
    const measured = measureRealizedItems(shelf.items, collapsedTopics, maxCols);
    const shelfHeight = Math.max(...measured.map(entry => entry.measure.height));
    const busHeight = 28 + Math.max(0, measured.length - 1) * TRACE_PITCH;

    const corridorTopY = southCursorY;
    const hubTopY = corridorTopY + busHeight;
    southCursorY = hubTopY + shelfHeight + SHELF_GAP_Y;

    realized.push({
      wing,
      halfPlane: 'south',
      shelfIndex: shelf.shelfIndex,
      hubTopY,
      corridorTopY,
      busHeight,
      shelfHeight,
      modules: placeShelfModulesX({
        measured,
        wing,
        halfPlane: 'south',
        shelfIndex: shelf.shelfIndex,
        hubTopY,
        spineHalfW,
      }),
    });
  }

  return realized;
}

export { realizeWingShelves };
export type { RealizeWingShelvesOptions };
